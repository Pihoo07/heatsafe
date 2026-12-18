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