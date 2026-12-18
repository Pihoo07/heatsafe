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

def compare_hazards(original_hazards, new_hazards):
    """Compare active hazards between two assessments."""

    original = get_active_hazards(original_hazards)
    current = get_active_hazards(new_hazards)

    comparisons = []
    matched_new_ids = set()

    for old_hazard in original:
        candidates = [
            new_hazard
            for new_hazard in current
            if share_safety_rule(old_hazard, new_hazard)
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
                "A different hazard type was detected "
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
):
    """Compare original and updated safety assessments."""

    original_hazards = original_audit["hazards"]
    new_hazards = new_assessment["hazards"]

    comparisons = compare_hazards(
        original_hazards,
        new_hazards,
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