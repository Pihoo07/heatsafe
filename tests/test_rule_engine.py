import pytest

from backend.rule_engine import (
    load_safety_rules,
    load_device_profiles,
    create_hazard,
    detect_device_usage_hazards,
    detect_ventilation_hazards,
    detect_electrical_hazards,
    validate_marker,
    process_visual_observations,
    calculate_overall_risk,
    generate_hazard_summary,
    generate_clarification_questions,
    run_safety_assessment,
)


def test_safety_rules_loaded():
    assert len(load_safety_rules()) == 11


def test_device_profiles_loaded():
    assert len(load_device_profiles()) == 11


def test_device_rule_references():
    rules = load_safety_rules()

    for profile in load_device_profiles().values():
        for rule_id in profile["applicable_rule_ids"]:
            assert rule_id in rules


def test_create_hazard():
    hazard = create_hazard("ELEC_001")

    assert hazard["severity"] == "critical"
    assert hazard["verification_required"] is False
    assert hazard["finding_status"] == "supported"


def test_unknown_rule():
    with pytest.raises(ValueError):
        create_hazard("INVALID_RULE")


def test_electrical_overload():
    analysis = {
        "connections": [{
            "connection_id": "connection_001",
            "load_status": "overloaded",
            "calculation_complete": True,
            "related_hazard_ids": [],
        }]
    }

    hazards = detect_electrical_hazards(analysis)

    assert len(hazards) == 1
    assert hazards[0]["rule_ids"] == ["ELEC_001"]
    assert hazards[0]["severity"] == "critical"

    assert hazards[0]["hazard_id"] in (
        analysis["connections"][0]["related_hazard_ids"]
    )


def test_extension_board_hazard():
    hazards = detect_device_usage_hazards([{
        "device_type": "electric_room_heater",
        "connection_type": "extension_board",
    }])

    assert len(hazards) == 1
    assert hazards[0]["rule_ids"] == ["ELEC_002"]


def test_sleeping_hazard():
    hazards = detect_device_usage_hazards([{
        "device_type": "electric_room_heater",
        "used_while_sleeping": True,
    }])

    assert len(hazards) == 1
    assert hazards[0]["rule_ids"] == ["DEV_001"]


def test_charcoal_hazards():
    hazards = detect_ventilation_hazards(
        [{"device_type": "charcoal_brazier"}],
        {
            "room_closed_during_heating": True,
            "carbon_monoxide_alarm_present": False,
        },
    )

    rule_ids = {h["rule_ids"][0] for h in hazards}

    assert rule_ids == {"CO_001", "VENT_001", "CO_002"}


def test_electric_heater_no_combustion_hazards():
    hazards = detect_ventilation_hazards(
        [{"device_type": "electric_room_heater"}],
        {"room_closed_during_heating": True},
    )

    assert hazards == []


def test_unknown_ventilation_information():
    hazards = detect_ventilation_hazards(
        [{"device_type": "gas_heater"}],
        {
            "room_closed_during_heating": None,
            "carbon_monoxide_alarm_present": None,
        },
    )

    assert hazards == []


def test_valid_marker():
    marker = {
        "type": "bounding_box",
        "x": 0.2,
        "y": 0.3,
        "width": 0.4,
        "height": 0.5,
    }

    assert validate_marker(marker) == marker


@pytest.mark.parametrize("marker", [
    None,
    {},
    {"type": "invalid"},
    {
        "type": "bounding_box",
        "x": 0.9,
        "y": 0.3,
        "width": 0.4,
        "height": 0.5,
    },
    {
        "type": "bounding_box",
        "x": -0.1,
        "y": 0.3,
        "width": 0.4,
        "height": 0.5,
    },
    {
        "type": "bounding_box",
        "x": 0.2,
        "y": 0.3,
        "width": 0,
        "height": 0.5,
    },
])
def test_invalid_markers(marker):
    assert validate_marker(marker) is None


def test_visual_observation():
    hazards = process_visual_observations([{
        "trigger": "combustible_near_heater",
        "confidence": "medium",
        "evidence": ["Curtain appears close to heater."],
    }])

    assert len(hazards) == 1
    assert hazards[0]["rule_ids"] == ["FIRE_001"]
    assert hazards[0]["verification_required"] is True


def test_unsupported_visual_observation():
    hazards = process_visual_observations([{
        "trigger": "unsupported_trigger",
        "evidence": ["Unsupported observation."],
    }])

    assert hazards == []


def test_highest_risk():
    hazards = [
        create_hazard("FIRE_001"),
        create_hazard("ELEC_001"),
    ]

    assert calculate_overall_risk(hazards) == "critical"


def test_incomplete_assessment():
    assert calculate_overall_risk([]) == "undetermined"


def test_complete_assessment_without_hazards():
    assert calculate_overall_risk([], True) == (
        "no_hazards_detected"
    )


def test_resolved_hazard():
    hazard = create_hazard("ELEC_001")
    hazard["finding_status"] = "resolved"

    assert calculate_overall_risk([hazard], True) == (
        "no_hazards_detected"
    )

    assert generate_hazard_summary([hazard])[
        "total_hazards"
    ] == 0


def test_hazard_summary():
    hazards = [
        create_hazard("ELEC_001"),
        create_hazard("FIRE_001"),
        create_hazard("GEN_001"),
    ]

    summary = generate_hazard_summary(hazards)

    assert summary["total_hazards"] == 3
    assert summary["critical"] == 1
    assert summary["high"] == 1
    assert summary["medium"] == 1
    assert summary["pending_verification"] == 2


def test_clarification_questions():
    hazard = create_hazard("FIRE_001")

    questions = generate_clarification_questions([
        hazard,
        create_hazard("ELEC_001"),
    ])

    assert len(questions) == 1
    assert questions[0]["hazard_id"] == hazard["hazard_id"]
    assert questions[0]["required"] is True


def test_unified_assessment():
    result = run_safety_assessment(
        heating_devices=[{
            "device_type": "electric_room_heater",
            "connection_type": "extension_board",
            "used_while_sleeping": True,
        }],
        ventilation={},
        electrical_analysis={"connections": []},
        visual_observations=[{
            "trigger": "combustible_near_heater",
            "confidence": "medium",
            "evidence": ["Curtain appears close to heater."],
        }],
    )

    assert result["overall_risk"] == "high"
    assert result["audit_status"] == "awaiting_verification"
    assert result["summary"]["total_hazards"] == 3
    assert len(result["clarification_questions"]) == 1

from backend.rule_engine import (
    apply_verification_answer,
    process_verification_answers,
)


def make_verification_audit():
    hazards = [
        create_hazard("FIRE_001"),
        create_hazard("ELEC_001"),
    ]

    return {
        "audit_id": "audit_test",
        "hazards": hazards,
        "clarification_questions":
            generate_clarification_questions(hazards),
    }


@pytest.mark.parametrize(
    "answer,status,required",
    [
        ("yes", "user_confirmed", False),
        ("no", "user_disputed", False),
        ("unknown", "unverified", True),
    ],
)
def test_verification_answer(answer, status, required):
    audit = make_verification_audit()
    hazard = audit["hazards"][0]
    question = audit["clarification_questions"][0]

    updated = apply_verification_answer(
        hazard, question, answer
    )

    assert updated["finding_status"] == status
    assert updated["verification_required"] is required
    assert updated["severity"] == hazard["severity"]
    assert hazard["finding_status"] == "unverified"


def test_invalid_verification_answer():
    audit = make_verification_audit()

    with pytest.raises(ValueError):
        apply_verification_answer(
            audit["hazards"][0],
            audit["clarification_questions"][0],
            "invalid",
        )


def test_verification_hazard_mismatch():
    audit = make_verification_audit()

    with pytest.raises(ValueError):
        apply_verification_answer(
            audit["hazards"][1],
            audit["clarification_questions"][0],
            "yes",
        )


def test_batch_verification():
    audit = make_verification_audit()
    question = audit["clarification_questions"][0]

    result = process_verification_answers(audit, [{
        "question_id": question["question_id"],
        "answer": "yes",
    }])

    assert result["audit_status"] == "completed"
    assert result["overall_risk"] == "critical"
    assert result["remaining_questions"] == []
    assert result["verification_summary"][
        "hazards_confirmed"
    ] == 1


def test_uncertain_verification():
    audit = make_verification_audit()
    question = audit["clarification_questions"][0]

    result = process_verification_answers(audit, [{
        "question_id": question["question_id"],
        "answer": "unknown",
    }])

    assert result["audit_status"] == "awaiting_verification"
    assert len(result["remaining_questions"]) == 1
    assert result["summary"]["pending_verification"] == 1


def test_disputed_hazard_remains_active():
    audit = make_verification_audit()
    question = audit["clarification_questions"][0]

    result = process_verification_answers(audit, [{
        "question_id": question["question_id"],
        "answer": "no",
    }])

    assert result["summary"]["total_hazards"] == 2
    assert result["summary"]["high"] == 1
    assert result["verification_summary"][
        "hazards_disputed"
    ] == 1


def test_duplicate_verification_answer():
    audit = make_verification_audit()
    question = audit["clarification_questions"][0]

    answer = {
        "question_id": question["question_id"],
        "answer": "yes",
    }

    with pytest.raises(ValueError):
        process_verification_answers(
            audit, [answer, answer]
        )


def test_unknown_question():
    audit = make_verification_audit()

    with pytest.raises(ValueError):
        process_verification_answers(audit, [{
            "question_id": "invalid_question",
            "answer": "yes",
        }])


def test_empty_verification_answers():
    audit = make_verification_audit()

    with pytest.raises(ValueError):
        process_verification_answers(audit, [])

def test_fallback_clarification_question():
    from backend.rule_engine import (
        create_hazard,
        generate_clarification_questions,
    )

    hazard = create_hazard("ELEC_001")
    hazard["verification_required"] = True
    hazard["finding_status"] = "unverified"

    questions = generate_clarification_questions(
        [hazard]
    )

    assert len(questions) == 1

    question = questions[0]

    assert question["hazard_id"] == hazard["hazard_id"]
    assert hazard["title"] in question["question"]
    assert question["required"] is True
    assert question["answer_type"] == "single_choice"

    assert [
        option["value"]
        for option in question["options"]
    ] == ["yes", "no", "unknown"]


def test_fallback_question_skips_resolved_hazard():
    from backend.rule_engine import (
        create_hazard,
        generate_clarification_questions,
    )

    hazard = create_hazard("ELEC_001")
    hazard["verification_required"] = True
    hazard["finding_status"] = "resolved"

    assert generate_clarification_questions(
        [hazard]
    ) == []


def test_disputed_retained_hazard_preserves_risk():
    from backend.rule_engine import (
        create_hazard,
        generate_clarification_questions,
        apply_verification_answer,
        calculate_overall_risk,
    )

    hazard = create_hazard("ELEC_001")
    hazard["verification_required"] = True
    hazard["finding_status"] = "unverified"

    question = generate_clarification_questions(
        [hazard]
    )[0]

    updated = apply_verification_answer(
        hazard, question, "no"
    )

    assert updated["finding_status"] == "user_disputed"
    assert updated["severity"] == "critical"

    assert calculate_overall_risk(
        [updated], assessment_complete=True
    ) == "critical"