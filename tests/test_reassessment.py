from backend.rule_engine import create_hazard

from backend.reassessment import (
    get_active_hazards,
    share_safety_rule,
    compare_hazards,
    apply_resolution_evidence,
    generate_reassessment_summary,
    run_reassessment,
)


def test_active_hazards():
    first = create_hazard("FIRE_001")
    second = create_hazard("ELEC_001")
    second["finding_status"] = "resolved"

    assert get_active_hazards([first, second]) == [first]


def test_same_rule_matching():
    first = create_hazard("FIRE_001")
    second = create_hazard("FIRE_001")

    assert share_safety_rule(first, second) is True


def test_different_rule_matching():
    first = create_hazard("FIRE_001")
    second = create_hazard("ELEC_001")

    assert share_safety_rule(first, second) is False


def test_persistent_hazard():
    old = [create_hazard("ELEC_001")]
    new = [create_hazard("ELEC_001")]

    result = compare_hazards(old, new)

    assert len(result) == 1
    assert result[0]["status"] == "persistent"


def test_missing_hazard_remains_uncertain():
    old = [create_hazard("FIRE_001")]

    result = compare_hazards(old, [])

    assert result[0]["status"] == "uncertain"


def test_new_hazard():
    new = [create_hazard("GEN_001")]

    result = compare_hazards([], new)

    assert result[0]["status"] == "new"


def test_resolution_with_validated_evidence():
    hazard = create_hazard("ELEC_001")

    comparisons = compare_hazards([hazard], [])

    result = apply_resolution_evidence(
        comparisons,
        {
            hazard["hazard_id"]:
                "Simulated validated electrical calculation."
        },
    )

    assert result[0]["status"] == "resolved"
    assert comparisons[0]["status"] == "uncertain"


def test_resolution_without_evidence():
    hazard = create_hazard("FIRE_001")

    comparisons = compare_hazards([hazard], [])

    result = apply_resolution_evidence(comparisons)

    assert result[0]["status"] == "uncertain"


def test_persistent_hazard_cannot_be_resolved():
    hazard = create_hazard("ELEC_001")

    comparisons = compare_hazards(
        [hazard],
        [create_hazard("ELEC_001")],
    )

    result = apply_resolution_evidence(
        comparisons,
        {hazard["hazard_id"]: "Reported improvement."},
    )

    assert result[0]["status"] == "persistent"


def test_reassessment_summary():
    comparisons = [
        {"status": "resolved"},
        {"status": "resolved"},
        {"status": "persistent"},
        {"status": "uncertain"},
        {"status": "new"},
    ]

    summary = generate_reassessment_summary(comparisons)

    assert summary["original_hazards"] == 4
    assert summary["resolved"] == 2
    assert summary["persistent"] == 1
    assert summary["uncertain"] == 1
    assert summary["new"] == 1
    assert summary["resolution_percentage"] == 50.0


def test_empty_reassessment_summary():
    summary = generate_reassessment_summary([])

    assert summary["original_hazards"] == 0
    assert summary["resolution_percentage"] == 0.0


def test_uncertain_critical_risk_retained():
    original = {
        "audit_id": "audit_test",
        "overall_risk": "critical",
        "hazards": [create_hazard("ELEC_001")],
    }

    new = {
        "hazards": [create_hazard("GEN_001")],
    }

    result = run_reassessment(original, new)

    assert result["previous_risk"] == "critical"
    assert result["current_risk"] == "critical"
    assert result["comparison_summary"]["uncertain"] == 1
    assert result["comparison_summary"]["new"] == 1


def test_risk_reduction_after_validated_resolution():
    hazard = create_hazard("ELEC_001")

    original = {
        "audit_id": "audit_test",
        "overall_risk": "critical",
        "hazards": [hazard],
    }

    new = {
        "hazards": [create_hazard("GEN_001")],
    }

    result = run_reassessment(
        original,
        new,
        {
            hazard["hazard_id"]:
                "Simulated validated electrical calculation."
        },
    )

    assert result["previous_risk"] == "critical"
    assert result["current_risk"] == "medium"
    assert result["comparison_summary"]["resolved"] == 1
    assert result["comparison_summary"][
        "resolution_percentage"
    ] == 100.0

def sample_resolution_data():
    original = {
        "hazards": [
            {
                "hazard_id": "hazard_001",
                "rule_ids": ["ELEC_001"],
                "finding_status": "supported",
            }
        ],
        "electrical_analysis": {
            "connections": [
                {
                    "connection_id": "connection_001",
                    "connection_type": "wall_socket",
                    "related_hazard_ids": ["hazard_001"],
                }
            ]
        },
    }

    updated = {
        "electrical_analysis": {
            "status": "completed",
            "connections": [
                {
                    "connection_id": "connection_001",
                    "connection_type": "wall_socket",
                    "calculation_complete": True,
                    "load_status": "within_rating",
                    "estimated_current_amps": 8.70,
                    "rated_current_amps": 16,
                }
            ],
        }
    }

    return original, updated


def test_supported_electrical_resolution():
    from backend.reassessment import evaluate_resolution_evidence

    original, updated = sample_resolution_data()

    result = evaluate_resolution_evidence(original, updated)

    assert "hazard_001" in result
    assert "not independently verified" in result["hazard_001"]


def test_resolution_with_incomplete_calculation():
    from backend.reassessment import evaluate_resolution_evidence

    original, updated = sample_resolution_data()

    updated["electrical_analysis"]["connections"][0][
        "calculation_complete"
    ] = False

    assert evaluate_resolution_evidence(original, updated) == {}


def test_resolution_with_changed_connection():
    from backend.reassessment import evaluate_resolution_evidence

    original, updated = sample_resolution_data()

    updated["electrical_analysis"]["connections"][0][
        "connection_id"
    ] = "connection_002"

    assert evaluate_resolution_evidence(original, updated) == {}


def test_resolution_with_remaining_overload():
    from backend.reassessment import evaluate_resolution_evidence

    original, updated = sample_resolution_data()

    updated["electrical_analysis"]["connections"][0][
        "load_status"
    ] = "overloaded"

    assert evaluate_resolution_evidence(original, updated) == {}


def test_resolution_with_partial_electrical_analysis():
    from backend.reassessment import evaluate_resolution_evidence

    original, updated = sample_resolution_data()

    updated["electrical_analysis"]["status"] = "partial"

    assert evaluate_resolution_evidence(original, updated) == {}


def test_visual_hazard_not_automatically_resolved():
    from backend.reassessment import evaluate_resolution_evidence

    original, updated = sample_resolution_data()

    original["hazards"][0]["rule_ids"] = ["FIRE_001"]

    assert evaluate_resolution_evidence(original, updated) == {}