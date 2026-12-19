"""Before-and-after safety reassessment engine for HeatSafe."""

from datetime import datetime, timezone
from uuid import uuid4

from backend.rule_engine import (
    SEVERITY_ORDER,
    calculate_overall_risk,
    generate_hazard_summary,
)


def get_active_hazards(hazards):
    """Return hazards that have not been resolved."""

    return [
        hazard
        for hazard in hazards
        if hazard.get("finding_status") != "resolved"
    ]


def get_hazard_rule_ids(hazard):
    """Return the safety rule IDs associated with a hazard."""

    return set(hazard.get("rule_ids", []))


def share_safety_rule(original_hazard, new_hazard):
    """Check whether two hazards share a safety rule."""

    return bool(
        get_hazard_rule_ids(original_hazard)
        & get_hazard_rule_ids(new_hazard)
    )

def reported_hazard_identity(hazard, assessment, request_data):
    """Return an unambiguous reported electrical identity, if available."""
    from decimal import Decimal
    evidence = hazard.get("evidence", [])
    if (
        hazard.get("finding_status") not in ("supported", "user_confirmed")
        or hazard.get("marker") is not None
        or "Finding retained from the previous audit." in evidence
    ):
        return None

    rules = set(hazard.get("rule_ids", []))
    if len(rules) != 1:
        return None

    rule = next(iter(rules))
    if rule in ("ELEC_001", "ELEC_003"):
        matches = [
            c for c in assessment.get("electrical_analysis", {}).get("connections", [])
            if hazard["hazard_id"] in c.get("related_hazard_ids", [])
        ]
        if len(matches) != 1:
            return None
        c = matches[0]
        identity = (rule, c.get("connection_id"), c.get("connection_type"))

    elif rule == "ELEC_002":
        matches = [
            d for d in (request_data or {}).get("heating_devices", [])
            if d.get("device_name")
            and f"Device: {d['device_name']}" in evidence
            and f"Device type: {d.get('device_type')}" in evidence
            and f"Connection type: {d.get('connection_type')}" in evidence
        ]
        if len(matches) != 1:
            return None
        d = matches[0]
        identity = (
            rule, d.get("device_id"), d.get("device_type"),
            d.get("connection_id"), d.get("connection_type"),
        )
    else:
        return None

    if any(
        not isinstance(value, str) or not value.strip()
        or value.lower() == "unknown"
        for value in identity
    ):
        return None

    if rule == "ELEC_002":
        quantity = d.get("quantity")
        if (
            isinstance(quantity, bool)
            or not isinstance(quantity, (int, Decimal))
            or quantity < 1
            or quantity != int(quantity)
        ):
            return None
        identity += (int(quantity),)

    return identity


def compare_hazards(
    original_hazards, new_hazards,
    original_identities=None, new_identities=None,
):
    """Compare active hazards between two assessments."""

    original = get_active_hazards(original_hazards)
    current = get_active_hazards(new_hazards)

    comparisons = []
    matched_new_ids = set()
    original_identities = original_identities or {}
    new_identities = new_identities or {}

    for old_hazard in original:
        old_identity = original_identities.get(old_hazard["hazard_id"])
        candidates = [
            new_hazard
            for new_hazard in current
            if share_safety_rule(old_hazard, new_hazard)
            and (
                old_identity is None
                or new_identities.get(new_hazard["hazard_id"]) is None
                or old_identity == new_identities[new_hazard["hazard_id"]]
            )
        ]

        if candidates:
            matched_new_ids.update(
                h["hazard_id"] for h in candidates
            )

            comparisons.append({
                "original_hazard_id": old_hazard["hazard_id"],
                "new_hazard_ids": [
                    h["hazard_id"] for h in candidates
                ],
                "status": "persistent",
                "reason": (
                    "The same type of hazard was detected "
                    "in the new assessment."
                ),
            })
            if (
                len(candidates) == 1
                and old_identity is not None
                and old_identity == new_identities.get(candidates[0]["hazard_id"])
            ):
                comparisons[-1]["same_reported_identity"] = True

        else:
            comparisons.append({
                "original_hazard_id": old_hazard["hazard_id"],
                "new_hazard_ids": [],
                "status": "uncertain",
                "reason": (
                    "The original hazard was not detected again. "
                    "Its resolution has not been verified."
                ),
            })

    for new_hazard in current:
        if new_hazard["hazard_id"] in matched_new_ids:
            continue

        comparisons.append({
            "original_hazard_id": None,
            "new_hazard_ids": [new_hazard["hazard_id"]],
            "status": "new",
            "reason": (
                "A new hazard or a different reported device or connection was detected "
                "in the new assessment."
            ),
        })

    return comparisons

def apply_resolution_evidence(comparisons, verified_resolutions=None):
    """Update comparisons using validated resolution evidence."""

    verified_resolutions = verified_resolutions or {}
    updated_comparisons = []

    for comparison in comparisons:
        updated = dict(comparison)

        hazard_id = comparison.get("original_hazard_id")

        evidence = verified_resolutions.get(hazard_id)

        if (
            comparison["status"] == "uncertain"
            and isinstance(evidence, str)
            and evidence.strip()
        ):
            updated["status"] = "resolved"
            updated["reason"] = (
                "Resolution supported by reassessment evidence."
            )
            updated["resolution_evidence"] = evidence.strip()

        updated_comparisons.append(updated)

    return updated_comparisons

def generate_reassessment_summary(comparisons):
    """Summarize before-and-after hazard comparisons."""

    summary = {
        "original_hazards": 0,
        "resolved": 0,
        "persistent": 0,
        "uncertain": 0,
        "new": 0,
        "resolution_percentage": 0.0,
    }

    for comparison in comparisons:
        status = comparison["status"]

        if status not in (
            "resolved", "persistent", "uncertain", "new"
        ):
            raise ValueError("Invalid comparison status.")

        summary[status] += 1

        if status != "new":
            summary["original_hazards"] += 1

    if summary["original_hazards"] > 0:
        summary["resolution_percentage"] = round(
            summary["resolved"]
            / summary["original_hazards"]
            * 100,
            2,
        )

    return summary

def run_reassessment(
    original_audit,
    new_assessment,
    verified_resolutions=None,
    updated_request_data=None,
):
    """Compare original and updated safety assessments."""

    original_hazards = original_audit["hazards"]
    new_hazards = new_assessment["hazards"]

    comparisons = compare_hazards(
        original_hazards,
        new_hazards,
        original_identities={
            h["hazard_id"]: reported_hazard_identity(
                h, original_audit, original_audit.get("request_data")
            )
            for h in original_hazards
        },
        new_identities={
            h["hazard_id"]: reported_hazard_identity(
                h, new_assessment, updated_request_data
            )
            for h in new_hazards
        },
    )

    comparisons = apply_resolution_evidence(
        comparisons,
        verified_resolutions,
    )

    summary = generate_reassessment_summary(comparisons)

    # Retain original warnings whose resolution is uncertain.
    uncertain_ids = {
        item["original_hazard_id"]
        for item in comparisons
        if item["status"] == "uncertain"
    }

    retained_hazards = [
        hazard
        for hazard in original_hazards
        if hazard["hazard_id"] in uncertain_ids
    ]

    effective_hazards = (
        get_active_hazards(new_hazards)
        + retained_hazards
    )

    overall_risk = calculate_overall_risk(
        effective_hazards,
        new_assessment.get("assessment_complete", False),
    )

    return {
        "reassessment_id": f"reassessment_{uuid4().hex}",
        "original_audit_id": original_audit["audit_id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "previous_risk": original_audit["overall_risk"],
        "current_risk": overall_risk,
        "comparison_summary": summary,
        "comparisons": comparisons,
        "hazards": effective_hazards,
        "summary": generate_hazard_summary(effective_hazards),
    }

def evaluate_resolution_evidence(original_audit, new_assessment):
    """Identify supported resolution of previous electrical overloads."""

    verified_resolutions = {}

    original_connections = original_audit.get(
        "electrical_analysis", {}
    ).get("connections", [])

    new_electrical = new_assessment.get(
        "electrical_analysis", {}
    )

    if new_electrical.get("status") != "completed":
        return verified_resolutions

    new_connections = {
        connection["connection_id"]: connection
        for connection in new_electrical.get("connections", [])
    }

    for hazard in original_audit.get("hazards", []):
        if hazard.get("finding_status") == "resolved":
            continue

        if "ELEC_001" not in hazard.get("rule_ids", []):
            continue

        hazard_id = hazard["hazard_id"]

        matching_connections = [
            connection
            for connection in original_connections
            if hazard_id in connection.get(
                "related_hazard_ids", []
            )
        ]

        if len(matching_connections) != 1:
            continue

        previous = matching_connections[0]

        current = new_connections.get(
            previous["connection_id"]
        )

        if current is None:
            continue

        if current["connection_type"] != previous["connection_type"]:
            continue

        if current.get("calculation_complete") is not True:
            continue

        if current.get("load_status") != "within_rating":
            continue

        if current.get("estimated_current_amps") is None:
            continue

        if current.get("rated_current_amps") is None:
            continue

        verified_resolutions[hazard_id] = (
            "Updated reported electrical specifications "
            f"for connection {current['connection_id']} "
            "no longer indicate an overload. "
            f"Estimated current: "
            f"{current['estimated_current_amps']} A. "
            f"Reported rating: "
            f"{current['rated_current_amps']} A. "
            "Electrical safety is not independently verified."
        )

    return verified_resolutions

def build_audit_snapshot(audit):
    """Build a compact audit summary for comparison."""

    summary = audit["summary"]

    return {
        "audit_id": audit["audit_id"],
        "object_key": audit["object_key"],
        "overall_risk": audit["overall_risk"],
        "total_hazards": summary["total_hazards"],
        "critical": summary["critical"],
        "high": summary["high"],
        "medium": summary["medium"],
        "low": summary["low"],
    }


def calculate_risk_trend(before, after, comparable=True):
    """Compare overall risk without using arbitrary scores."""

    risk_order = {
        "no_hazards_detected": 0,
        "low": 1,
        "medium": 2,
        "high": 3,
        "critical": 4,
    }

    if not comparable:
        return "undetermined"

    if before not in risk_order or after not in risk_order:
        return "undetermined"

    if risk_order[after] < risk_order[before]:
        return "improved"

    if risk_order[after] > risk_order[before]:
        return "worsened"

    return "unchanged"

def build_reassessment_response(
    original_audit,
    new_audit,
    reassessment,
):
    """Convert internal comparisons into the public API format."""

    previous_hazards = {
        hazard["hazard_id"]: hazard
        for hazard in original_audit["hazards"]
    }

    current_hazards = {
        hazard["hazard_id"]: hazard
        for hazard in new_audit["hazards"]
    }

    status_map = {
        "resolved": "addressed",
        "persistent": "remaining",
        "uncertain": "uncertain",
        "new": "new",
    }

    hazard_comparison = []

    for item in reassessment["comparisons"]:
        previous_id = item["original_hazard_id"]
        current_ids = item["new_hazard_ids"]

        previous = previous_hazards.get(previous_id)

        current = None

        if len(current_ids) == 1:
            current = current_hazards.get(current_ids[0])

        if item["status"] == "uncertain":
            retained_id = item.get("retained_hazard_id")

            if retained_id:
                current = current_hazards.get(retained_id)

        status = status_map[item["status"]]

        if len(current_ids) > 1:
            status = "uncertain"

        if (
            status == "remaining"
            and current
            and current.get("verification_required")
        ):
            status = "uncertain"

        evidence = []

        if current:
            evidence.extend(current.get("evidence", []))

        if item.get("resolution_evidence"):
            evidence.append(item["resolution_evidence"])

        if not evidence:
            evidence.append(item["reason"])

        reference = previous or current

        hazard_comparison.append({
            "previous_hazard_id": previous_id,
            "current_hazard_id": (
                current["hazard_id"] if current else None
            ),
            "title": reference["title"],
            "previous_severity": (
                previous["severity"] if previous else None
            ),
            "current_severity": (
                current["severity"] if current else None
            ),
            "comparison_status": status,
            "evidence": evidence,
            "message": (
                "Additional verification is required."
                if status == "uncertain"
                else item["reason"]
            ),
        })

    before = build_audit_snapshot(original_audit)
    after = build_audit_snapshot(new_audit)

    counts = {
        status: sum(
            item["comparison_status"] == status
            for item in hazard_comparison
        )
        for status in status_map.values()
    }

    comparable = (
        original_audit.get("assessment_complete", False)
        and new_audit.get("assessment_complete", False)
        and counts["uncertain"] == 0
    )

    return {
        "status": "success",
        "reassessment_id": reassessment["reassessment_id"],
        "original_audit_id": original_audit["audit_id"],
        "new_audit_id": new_audit["audit_id"],
        "audit_status": new_audit["audit_status"],
        "created_at": reassessment["created_at"],

        "comparison": {
            "before": before,
            "after": after,
            "changes": {
                "addressed_hazards": counts["addressed"],
                "remaining_hazards": counts["remaining"],
                "new_hazards": counts["new"],
                "uncertain_hazards": counts["uncertain"],
                "hazard_count_change": (
                    after["total_hazards"]
                    - before["total_hazards"]
                ),
                "risk_trend": calculate_risk_trend(
                    before["overall_risk"],
                    after["overall_risk"],
                    comparable,
                ),
            },
        },

        "hazard_comparison": hazard_comparison,

        "limitations": [
            "Comparisons depend on image quality and "
            "user-reported information.",

            "An addressed finding is not a professional "
            "safety certification.",

            "Hazards outside the visible image may "
            "remain undetected.",

            "Electrical calculations cannot establish "
            "wiring or socket safety.",
        ],
    }

def prepare_updated_assessment(
    original_audit,
    new_assessment,
    reassessment,
):
    """Preserve unresolved hazards in the updated assessment."""

    from backend.rule_engine import (
        generate_clarification_questions,
    )

    previous_hazards = {
        hazard["hazard_id"]: hazard
        for hazard in original_audit["hazards"]
    }

    hazards = [
        dict(hazard)
        for hazard in new_assessment["hazards"]
    ]

    candidate_counts = {}

    for item in reassessment["comparisons"]:
        if item["original_hazard_id"] is not None:
            for current_id in item["new_hazard_ids"]:
                candidate_counts[current_id] = (
                    candidate_counts.get(current_id, 0) + 1
                )

    for item in reassessment["comparisons"]:
        previous_id = item["original_hazard_id"]

        if previous_id is None:
            continue

        previous = previous_hazards[previous_id]
        current_ids = item["new_hazard_ids"]

        ambiguous = (
            len(current_ids) > 1
            or any(
                candidate_counts.get(current_id, 0) > 1
                for current_id in current_ids
            )
        )

        if ambiguous:
            item["status"] = "uncertain"

        matched = [
            hazard for hazard in hazards
            if hazard["hazard_id"] in current_ids
        ]

        previous_severity = SEVERITY_ORDER.get(
            previous["severity"], 0
        )

        lower_severity = (
            bool(matched)
            and all(
                SEVERITY_ORDER.get(h["severity"], 0)
                < previous_severity
                for h in matched
            )
        )

        if lower_severity and item["status"] != "resolved":
            item["status"] = "uncertain"

        if item["status"] == "persistent":
            if item.get("same_reported_identity") and not ambiguous:
                item["reason"] = (
                    "The finding remains indicated for the same reported "
                    "device or connection. Physical safety is not "
                    "independently verified."
                )
                continue

            item["status"] = "uncertain"
            item["reason"] = (
                "A similar hazard was detected again, "
                "but matching safety rules alone cannot "
                "establish that it is the same physical "
                "hazard."
            )

        if item["status"] != "uncertain":
            continue

        retained = dict(previous)

        retained["hazard_id"] = f"hazard_{uuid4().hex}"
        retained["marker"] = None
        retained["finding_status"] = "unverified"
        retained["confidence"] = "low"
        retained["verification_required"] = True

        retained["evidence"] = [
            "Finding retained from the previous audit.",
            "Available reassessment evidence does not "
            "establish that the condition was addressed.",
            *previous.get("evidence", []),
        ]

        hazards.append(retained)
        item["retained_hazard_id"] = retained["hazard_id"]

    hazards.sort(
        key=lambda hazard: SEVERITY_ORDER.get(
            hazard["severity"], 0
        ),
        reverse=True,
    )

    updated = dict(new_assessment)

    updated["hazards"] = hazards

    updated["summary"] = generate_hazard_summary(
        hazards
    )

    updated["overall_risk"] = calculate_overall_risk(
        hazards,
        new_assessment.get("assessment_complete", False),
    )

    updated["clarification_questions"] = (
        generate_clarification_questions(hazards)
    )

    updated["audit_status"] = (
        "awaiting_verification"
        if any(
            hazard.get("verification_required")
            for hazard in hazards
        )
        else "completed"
    )

    updated["limitations"] = list(
        new_assessment.get("limitations", [])
    )

    if any(
        item["status"] == "uncertain"
        for item in reassessment["comparisons"]
    ):
        updated["limitations"].append(
            "Some previous hazards remain unresolved. "
            "Their absence from the new photograph "
            "does not establish resolution."
        )

    return updated