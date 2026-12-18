import json
from io import BytesIO
from unittest.mock import Mock

import pytest
from PIL import Image
from botocore.exceptions import ClientError

from backend.bedrock_service import (
    BedrockAnalysisError,
    preprocess_image,
    build_converse_request,
    parse_bedrock_response,
    validate_visual_analysis,
    analyze_room_image,
)


def make_image(width=800, height=600, image_format="JPEG"):
    buffer = BytesIO()

    Image.new(
        "RGB", (width, height), "white"
    ).save(buffer, format=image_format)

    return buffer.getvalue()


def make_analysis():
    return {
        "image_quality": "clear",
        "observations": [],
        "limitations": [],
    }


def make_response(data):
    return {
        "stopReason": "end_turn",
        "output": {
            "message": {
                "content": [
                    {"text": json.dumps(data)}
                ]
            }
        },
    }


def test_valid_image():
    result = preprocess_image(make_image())

    assert result["format"] == "jpeg"
    assert result["width"] == 800
    assert result["height"] == 600


def test_image_resize():
    result = preprocess_image(make_image(2400, 1800))

    assert result["width"] == 1600
    assert result["height"] == 1200


def test_png_conversion():
    result = preprocess_image(
        make_image(image_format="PNG")
    )

    assert result["format"] == "jpeg"


@pytest.mark.parametrize(
    "invalid_image",
    [b"", b"invalid image", None],
)
def test_invalid_image(invalid_image):
    with pytest.raises(BedrockAnalysisError):
        preprocess_image(invalid_image)


def test_oversized_image():
    with pytest.raises(BedrockAnalysisError):
        preprocess_image(b"x" * (5 * 1024 * 1024 + 1))


def test_unsupported_image_format():
    with pytest.raises(BedrockAnalysisError):
        preprocess_image(
            make_image(image_format="BMP")
        )


def test_converse_request():
    request = build_converse_request(
        {"format": "jpeg", "bytes": b"test"},
        model_id="test-model",
    )

    assert request["modelId"] == "test-model"
    assert request["messages"][0]["role"] == "user"
    assert request["inferenceConfig"]["temperature"] == 0.0


def test_missing_model_id(monkeypatch):
    monkeypatch.setattr(
        "backend.bedrock_service.BEDROCK_MODEL_ID",
        None,
    )

    with pytest.raises(BedrockAnalysisError):
        build_converse_request(
            {"format": "jpeg", "bytes": b"test"}
        )


def test_valid_response():
    analysis = make_analysis()

    assert parse_bedrock_response(
        make_response(analysis)
    ) == analysis


def test_invalid_json():
    response = make_response(make_analysis())

    response["output"]["message"]["content"] = [
        {"text": "invalid JSON"}
    ]

    with pytest.raises(BedrockAnalysisError):
        parse_bedrock_response(response)


def test_incomplete_response():
    response = make_response(make_analysis())
    response["stopReason"] = "max_tokens"

    with pytest.raises(BedrockAnalysisError):
        parse_bedrock_response(response)


def test_invalid_image_quality():
    analysis = make_analysis()
    analysis["image_quality"] = "unknown"

    with pytest.raises(BedrockAnalysisError):
        parse_bedrock_response(make_response(analysis))


def test_invalid_observations_array():
    analysis = make_analysis()
    analysis["observations"] = "invalid"

    with pytest.raises(BedrockAnalysisError):
        parse_bedrock_response(make_response(analysis))


def test_unsupported_trigger():
    analysis = make_analysis()

    analysis["observations"] = [
        {"trigger": "fake_hazard"}
    ]

    result = validate_visual_analysis(analysis)

    assert result["observations"] == []
    assert result["image_quality"] == "limited"


def test_invalid_confidence_and_marker():
    analysis = make_analysis()

    analysis["observations"] = [
        {
            "trigger": "trailing_cable",
            "confidence": "invalid",
            "evidence": ["Cable across floor."],
            "marker": {
                "type": "bounding_box",
                "x": 2,
                "y": 0.2,
                "width": 0.3,
                "height": 0.3,
            },
        }
    ]

    result = validate_visual_analysis(analysis)

    assert result["observations"][0]["confidence"] == "low"
    assert result["observations"][0]["marker"] is None


def test_unusable_image():
    analysis = make_analysis()
    analysis["image_quality"] = "unusable"

    result = validate_visual_analysis(analysis)

    assert result["observations"] == []
    assert result["limitations"]


def test_simulated_bedrock_analysis():
    client = Mock()

    client.converse.return_value = make_response(
        make_analysis()
    )

    result = analyze_room_image(
        make_image(),
        model_id="test-model",
        client=client,
    )

    assert result == make_analysis()
    client.converse.assert_called_once()


def test_bedrock_api_failure():
    client = Mock()

    client.converse.side_effect = ClientError(
        {
            "Error": {
                "Code": "AccessDeniedException",
                "Message": "Access denied",
            }
        },
        "Converse",
    )

    with pytest.raises(BedrockAnalysisError):
        analyze_room_image(
            make_image(),
            model_id="test-model",
            client=client,
        )