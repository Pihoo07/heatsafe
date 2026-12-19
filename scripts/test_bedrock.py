import json
from io import BytesIO
from unittest.mock import Mock

from PIL import Image

from backend.bedrock_service import analyze_room_image


def main():
    image_buffer = BytesIO()

    Image.new(
        "RGB", (800, 600), "white"
    ).save(image_buffer, format="JPEG")

    simulated_analysis = {
        "image_quality": "clear",
        "observations": [
            {
                "trigger": "combustible_near_heater",
                "confidence": "medium",
                "evidence": [
                    "A curtain appears near a heater."
                ],
                "marker": {
                    "type": "bounding_box",
                    "x": 0.2,
                    "y": 0.3,
                    "width": 0.25,
                    "height": 0.4,
                },
            }
        ],
        "limitations": [],
    }

    mock_client = Mock()

    mock_client.converse.return_value = {
        "stopReason": "end_turn",
        "output": {
            "message": {
                "content": [
                    {
                        "text": json.dumps(
                            simulated_analysis
                        )
                    }
                ]
            }
        },
    }

    result = analyze_room_image(
        image_buffer.getvalue(),
        model_id="test-model",
        client=mock_client,
    )

    mock_client.converse.assert_called_once()

    assert result == simulated_analysis

    print(json.dumps(result, indent=4))
    print("\nSimulated Bedrock analysis passed!")


if __name__ == "__main__":
    main()