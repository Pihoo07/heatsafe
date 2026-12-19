# HeatSafe - API Contract

## 1. Overview

HeatSafe is an AI-powered winter home safety auditing
application that analyzes room images, heating devices,
electrical load and ventilation information to identify
potential safety hazards and recommend corrective actions.

## 2. API Configuration

- API version: 1.0
- Communication protocol: HTTPS
- Request format: JSON
- Response format: JSON
- Image storage: Amazon S3
- Backend: AWS Lambda and Amazon API Gateway
- AI service: Amazon Bedrock
- Database: Amazon DynamoDB

Frontend environment variable:

`VITE_API_BASE_URL`

The actual API base URL will be provided after AWS deployment.

### 2.1 Authentication and Authorization

HeatSafe uses Amazon Cognito User Pools for user registration, email verification and authentication.

Frontend authentication configuration:

- AWS region: ap-southeast-2 (planned deployment region).
- Authentication library: amazon-cognito-identity-js.
- Registration attributes: email and password. Password is a credential, not a Cognito user attribute.
- Email verification: required.
- Authentication flow: Secure Remote Password (SRP).
- Application client secret: none.
- Access token validity: 60 minutes.
- ID token validity: 60 minutes.
- Refresh token validity: 7 days.

The Cognito User Pool ID, App Client ID and deployed API Gateway base URL will be provided after successful AWS deployment.

### 2.2 Protected Endpoints

| Method | Endpoint | Authentication |
|---|---|---|
| GET | /health | Public |
| POST | /upload-url | Required |
| POST | /audit | Required |
| POST | /verify | Required |
| POST | /reassess | Required |
| GET | /audit/{audit_id} | Required |
| OPTIONS | CORS preflight | Public |

All protected API requests must include the following HTTP header:

`Authorization: Bearer <access_token>`

The frontend must use the Cognito access token rather than the ID token.

API Gateway validates JWT tokens before forwarding protected requests to Lambda. The backend uses the verified Cognito sub claim to enforce resource ownership.

The frontend must not supply a user ID or owner ID as proof of authorization.

### 2.3 Authentication Errors

- HTTP 401 UNAUTHORIZED: Authentication is missing, invalid or expired.
- HTTP 403 ACCESS_DENIED: The authenticated user is not authorized to access the requested resource.

API Gateway may return its own error response format when JWT validation fails. The frontend must handle HTTP status codes even when the standard HeatSafe error fields are absent.

For expired sessions, the frontend should attempt token refresh. If refresh fails, redirect the user to login.

A 403 response should display an access-denied message rather than repeatedly refreshing the session.

### 2.4 Presigned S3 Requests

Cognito authorization headers are required for protected HeatSafe API endpoints, not for direct presigned S3 requests.

For image uploads, use the returned upload URL, HTTP method and required headers.

For image viewing, use the returned temporary view URL.

Do not attach Cognito access tokens to presigned S3 requests.

Presigned URLs must not be logged, publicly shared or treated as permanent image URLs.

### 2.5 Frontend Configuration

The frontend may use the following environment variables:

- VITE_AWS_REGION
- VITE_COGNITO_USER_POOL_ID
- VITE_COGNITO_CLIENT_ID
- VITE_API_BASE_URL

These are public application configuration values, not AWS secret credentials.

AWS access keys, secret access keys and private credentials must never be included in the frontend application.

## 3. API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /health | Check backend availability |
| POST | /upload-url | Generate a presigned S3 upload URL |
| POST | /audit | Perform an initial safety audit |
| POST | /verify | Verify and clarify detected hazards |
| POST | /reassess | Reassess safety after corrective actions |
| GET | /audit/{id} | Retrieve an existing audit |

## 4. General Conventions

- JSON field names use snake_case.
- Every audit has a unique audit_id.
- Every hazard has a unique hazard_id within its audit.
- Timestamps use ISO 8601 in UTC.
- Image coordinates are normalized between 0 and 1.
- Electrical power is measured in watts.
- Electrical current is measured in amperes.
- Voltage is measured in volts.

## 5. Safety Limitations

- AI-detected hazards are potential hazards, not certified findings.
- Image-based hazard locations are approximate.
- Carbon monoxide levels cannot be measured from images.
- Exact physical distances cannot be reliably determined from images alone.
- Uncertain observations require user verification.
- HeatSafe does not replace professional safety inspections.

## 6. Health Check API

### Endpoint

GET /health

### Purpose

Check whether the HeatSafe backend is running and accessible.

### Request

No request body is required.

### Successful Response

HTTP Status: 200 OK

```json
{
  "status": "ok",
  "service": "heatsafe",
  "version": "1.0.0"
}
```

### Error Response

HTTP Status: 503 Service Unavailable

```json
{
  "status": "error",
  "message": "Backend service unavailable"
}
```

## 7. Secure Image Upload API

### Endpoint

POST /upload-url

### Purpose

Generate a temporary presigned URL for uploading
a room image directly to a private Amazon S3 bucket.

### Request Body

```json
{
  "file_name": "living_room.jpg",
  "content_type": "image/jpeg",
  "file_size": 2048000
}
```

### Successful Response

HTTP Status: 200 OK

```json
{
  "upload_id": "upload_11111111111111111111111111111111",
  "upload_url": "https://example-presigned-s3-url",
  "object_key": "uploads/user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/upload_11111111111111111111111111111111/living_room.jpg",
  "expires_in": 300,
  "upload_method": "PUT",
  "headers": {
    "Content-Type": "image/jpeg"
  }
}
```

### Upload Restrictions

- Supported types: image/jpeg, image/png, image/webp.
- Maximum file size: 5242880 bytes (5 MiB).
- Presigned URL expiration: 300 seconds.
- S3 bucket must remain private.
- Object keys must be generated by the backend.
- Object keys are scoped to the authenticated user's storage namespace.
- The frontend must treat object keys as opaque strings and must not construct, modify or parse them.
- Uploaded images must be validated before AI analysis.
- Declared file size alone does not enforce the actual S3 upload size.
- Original file names must be sanitized.
- S3 image versioning preserves the exact image analyzed by an audit.
- Presigned URLs must not be logged or publicly shared.

### Frontend Upload Process

1. Select a room image.
2. Validate the file type and size.
3. Send file metadata to POST /upload-url with the Cognito access token.
4. Receive the presigned URL, object key, upload method and required headers.
5. Upload the raw image bytes using HTTP PUT, not multipart form data.
6. Use the headers returned by the backend.
7. Do not include the Cognito Authorization header in the direct S3 request.
8. Confirm successful upload.
9. Send the unchanged object_key to POST /audit with the Cognito access token.
10. If the upload URL expires, request a new presigned upload URL.

### Error Response

HTTP Status: 400 Bad Request

```json
{
  "status": "error",
  "error_code": "INVALID_FILE",
  "message": "Unsupported image type or file size."
}
```

## 8. Initial Safety Audit API

### Endpoint

POST /audit

### Purpose

Perform an AI-powered winter home safety audit using
a room image, heating device information, electrical
details and ventilation information.

### Request Body

```json
{
  "object_key": "uploads/user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/upload_11111111111111111111111111111111/living_room.jpg",
  "room": {
    "room_type": "bedroom",
    "room_size": "medium"
  },
  "heating_devices": [
    {
      "device_id": "device_001",
      "device_type": "electric_room_heater",
      "device_name": "Room Heater",
      "power_watts": 2000,
      "quantity": 1,
      "connection_type": "extension_board",
      "connection_id": "connection_001",
      "used_while_sleeping": false
    }
  ],
  "electrical": {
    "supply_voltage": 230,
    "connections": [
      {
        "connection_id": "connection_001",
        "connection_type": "extension_board",
        "rated_current_amps": 6,
        "other_connected_devices": [
          {
            "device_name": "Electric Kettle",
            "power_watts": 1500,
            "quantity": 1
          }
        ]
      }
    ]
  },
  "ventilation": {
    "windows_present": true,
    "windows_open": false,
    "exhaust_fan_present": false,
    "room_closed_during_heating": true,
    "carbon_monoxide_alarm_present": null
  }
}
```

### Supported Room Types

- bedroom
- living_room
- kitchen
- bathroom
- study_room
- other

### Supported Room Sizes

- small
- medium
- large
- unknown

### Supported Heating Device Types

- electric_room_heater
- fan_heater
- radiant_heater
- oil_filled_radiator
- electric_blanket
- gas_heater
- kerosene_heater
- charcoal_brazier
- wood_stove
- other
- unknown

### Supported Connection Types

- wall_socket
- extension_board
- power_strip
- not_applicable
- unknown

### Input Validation

- object_key is required.
- The uploaded image must exist in the authorized upload scope.
- room, heating_devices, electrical and ventilation are required.
- At least one heating device must be provided.
- Device quantity must be a positive integer.
- Power ratings must be positive numbers or null.
- Electrical ratings must be positive numbers or null.
- Unknown numeric values must be represented using null.
- Unknown boolean values must be represented using null.
- Unknown categorical values must use "unknown" where supported.
- Device IDs must be unique within the request.
- Connection IDs must be unique within the request.
- Electrical connection references must match existing connection IDs.
- Non-electric heating devices may use not_applicable
  as their connection_type and null as their connection_id.
- Missing information must not be treated as evidence of safety.

### Backend Processing

1. Validate the incoming request.
2. Retrieve the authorized room image from Amazon S3.
3. Validate and preprocess the image.
4. Send the image and relevant context to Amazon Bedrock.
5. Identify potential visible safety hazards.
6. Apply documented safety rules.
7. Calculate estimated electrical loads.
8. Evaluate reported ventilation conditions.
9. Generate corrective recommendations.
10. Generate clarification questions for uncertain findings.
11. Store the audit result in Amazon DynamoDB.
12. Return the structured audit report to the frontend.

### Safety Requirements

- Do not invent device specifications.
- Do not assume unknown electrical ratings.
- Do not infer carbon monoxide concentration from images.
- Do not claim that a room is completely safe.
- Distinguish visible observations from user-reported facts.
- Distinguish calculated risks from AI-generated observations.
- Flag uncertain findings for verification.
- Electrical calculations must be performed by deterministic
  Python logic rather than the AI model.
- Safety recommendations must be supported by applicable
  documented safety rules.

## 9. Initial Safety Audit Response

### Successful Response

HTTP Status: 200 OK

```json
{
  "status": "success",
  "audit_id": "audit_001",
  "audit_status": "awaiting_verification",
  "created_at": "2026-12-17T14:00:00Z",
  "updated_at": "2026-12-17T14:00:00Z",
  "object_key": "uploads/user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/upload_11111111111111111111111111111111/living_room.jpg",
  "image_access": {
    "view_url": "https://example.invalid/mock-room-image",
    "expires_in": 300
  },
  "overall_risk": "critical",
  "summary": {
    "total_hazards": 4,
    "critical": 1,
    "high": 2,
    "medium": 1,
    "low": 0,
    "pending_verification": 2
  },
  "hazards": [
    {
      "hazard_id": "hazard_001",
      "category": "electrical",
      "title": "Extension board overload",
      "description": "The estimated simultaneous electrical load exceeds the reported extension board rating.",
      "severity": "critical",
      "confidence": "high",
      "source": "calculation",
      "evidence": [
        "Reported heater power: 2000 W",
        "Reported kettle power: 1500 W",
        "Reported extension board rating: 6 A",
        "Estimated combined current: 15.22 A"
      ],
      "potential_consequences": [
        "Overheating",
        "Electrical fire"
      ],
      "recommendations": [
        "Stop using the overloaded extension board.",
        "Follow the heater manufacturer's connection requirements.",
        "Have the electrical connection checked if its suitability is uncertain."
      ],
      "marker": null,
      "verification_required": false,
      "finding_status": "supported",
      "rule_ids": [
        "ELEC_001"
      ]
    },
        {
      "hazard_id": "hazard_004",
      "category": "electrical",
      "title": "Heater connected to an extension board",
      "description": "A portable electric space heater is connected through an extension board or power strip.",
      "severity": "high",
      "confidence": "high",
      "source": "user_input",
      "evidence": [
        "Reported connection type: extension_board"
      ],
      "potential_consequences": [
        "Connection overheating",
        "Electrical fire"
      ],
      "recommendations": [
        "Connect the heater directly to a suitable rated wall outlet.",
        "Follow the heater manufacturer's instructions."
      ],
      "marker": null,
      "verification_required": false,
      "finding_status": "supported",
      "rule_ids": [
        "ELEC_002"
      ]
    },
    {
      "hazard_id": "hazard_002",
      "category": "fire",
      "title": "Combustible material near heater",
      "description": "A curtain appears to be close to the heater.",
      "severity": "high",
      "confidence": "medium",
      "source": "visual_ai",
      "evidence": [
        "Curtain visible near the heating device."
      ],
      "potential_consequences": [
        "Ignition of combustible material",
        "Fire"
      ],
      "recommendations": [
        "Keep combustible materials away from the heater.",
        "Follow the manufacturer's minimum clearance requirements."
      ],
      "marker": {
        "type": "bounding_box",
        "x": 0.62,
        "y": 0.25,
        "width": 0.18,
        "height": 0.42
      },
      "verification_required": true,
      "finding_status": "unverified",
      "rule_ids": [
        "FIRE_001"
      ]
    },
    {
      "hazard_id": "hazard_003",
      "category": "general",
      "title": "Potential trip hazard",
      "description": "A power cable appears to cross a walking area.",
      "severity": "medium",
      "confidence": "medium",
      "source": "visual_ai",
      "evidence": [
        "Cable visible across the floor."
      ],
      "potential_consequences": [
        "Tripping",
        "Accidental displacement of the heater"
      ],
      "recommendations": [
        "Route the cable away from walking areas.",
        "Do not cover the cable with rugs."
      ],
      "marker": {
        "type": "bounding_box",
        "x": 0.25,
        "y": 0.75,
        "width": 0.35,
        "height": 0.12
      },
      "verification_required": true,
      "finding_status": "unverified",
      "rule_ids": [
        "GEN_001"
      ]
    }
  ],
  "electrical_analysis": {
    "status": "completed",
    "supply_voltage": 230,
    "total_known_power_watts": 3500,
    "connections": [
      {
        "connection_id": "connection_001",
        "connection_type": "extension_board",
        "rated_current_amps": 6,
        "rated_power_watts": 1380,
        "connected_power_watts": 3500,
        "estimated_current_amps": 15.22,
        "utilization_percent": 253.62,
        "load_status": "overloaded",
        "severity": "critical",
        "calculation_complete": true,
        "connected_devices": [
          {
            "device_name": "Room Heater",
            "power_watts": 2000,
            "quantity": 1,
            "total_power_watts": 2000
          },
          {
            "device_name": "Electric Kettle",
            "power_watts": 1500,
            "quantity": 1,
            "total_power_watts": 1500
          }
        ],
        "related_hazard_ids": [
          "hazard_001"
        ],
        "recommendations": [
          "Stop using the overloaded extension board.",
          "Follow the heater manufacturer's connection requirements."
        ]
      }
    ],
    "missing_information": [],
    "assumptions": [
      "Connected devices may operate simultaneously.",
      "Current estimates assume predominantly resistive loads.",
      "Electrical ratings are supplied by the user."
    ]
  },
    "clarification_questions": [
    {
      "question_id": "question_001",
      "hazard_id": "hazard_002",
      "question": "Is the curtain within the minimum clearance specified by the heater manufacturer?",
      "answer_type": "single_choice",
      "options": [
        {
          "value": "yes",
          "label": "Yes"
        },
        {
          "value": "no",
          "label": "No"
        },
        {
          "value": "unknown",
          "label": "Not sure"
        }
      ],
      "required": true
    },
    {
      "question_id": "question_002",
      "hazard_id": "hazard_003",
      "question": "Does the cable cross an area where people normally walk?",
      "answer_type": "single_choice",
      "options": [
        {
          "value": "yes",
          "label": "Yes"
        },
        {
          "value": "no",
          "label": "No"
        },
        {
          "value": "unknown",
          "label": "Not sure"
        }
      ],
      "required": true
    }
  ],
  "limitations": [
    "Visual findings are approximate.",
    "Electrical calculations depend on user-reported specifications.",
    "Carbon monoxide concentration cannot be measured from an image.",
    "The audit does not certify room safety."
  ],
  "reassessment_history": []
}
```

### Supported Hazard Categories

- electrical
- fire
- ventilation
- carbon_monoxide
- burn
- device_usage
- general

### Supported Severity Levels

- critical
- high
- medium
- low

### Supported Confidence Levels

- high
- medium
- low

Confidence represents qualitative evidence strength,
not a calibrated statistical probability.

### Supported Evidence Sources

- visual_ai
- user_input
- calculation
- rule_engine
- combined

### Supported Finding Statuses

- unverified
- supported
- user_confirmed
- user_disputed
- resolved

A supported or user-confirmed finding does not
represent independent professional verification.

### Supported Audit Statuses

- awaiting_verification
- completed
- reassessed

### Supported Overall Risk Values

- critical
- high
- medium
- low
- undetermined
- no_hazards_detected

### Overall Risk Calculation

- Overall risk is determined by the highest severity
  among active findings.
- Critical findings take priority over other findings.
- Unverified findings must remain visibly marked.
- Missing evidence must not reduce the risk level.
- If no hazards are detected but essential information
  is missing, return undetermined.
- No hazards detected does not mean the room is safe.
- Resolved findings remain available in audit history.

### Response Requirements

- Every hazard must have a unique hazard_id.
- Every clarification question must have a unique question_id.
- Every clarification question must reference an existing hazard.
- Recommendations must be actionable.
- Evidence must support the reported finding.
- AI must not fabricate observations or specifications.
- Safety rule references must correspond to implemented rules.
- Non-visual hazards may have a null marker.
- Summary counts must match the returned active hazards.
- The backend must validate AI output before returning it.
- The backend must calculate overall risk and summary counts.
- Critical warnings must not be hidden while verification
  is pending.
- Missing or incomplete analysis must be disclosed.

## 10. Electrical Load Analysis Response

The electrical_analysis object is included in the
successful audit response.

Electrical calculations are performed using deterministic
Python logic, independently of Amazon Bedrock.

### Example Response Object

```json
{
  "electrical_analysis": {
    "status": "completed",
    "supply_voltage": 230,
    "total_known_power_watts": 3500,
    "connections": [
      {
        "connection_id": "connection_001",
        "connection_type": "extension_board",
        "rated_current_amps": 6,
        "rated_power_watts": 1380,
        "connected_power_watts": 3500,
        "estimated_current_amps": 15.22,
        "utilization_percent": 253.62,
        "load_status": "overloaded",
        "severity": "critical",
        "calculation_complete": true,
        "connected_devices": [
          {
            "device_name": "Room Heater",
            "power_watts": 2000,
            "quantity": 1,
            "total_power_watts": 2000
          },
          {
            "device_name": "Electric Kettle",
            "power_watts": 1500,
            "quantity": 1,
            "total_power_watts": 1500
          }
        ],
        "related_hazard_ids": [
          "hazard_001"
        ],
        "recommendations": [
          "Stop using the overloaded extension board.",
          "Follow the heater manufacturer's connection requirements."
        ]
      }
    ],
    "missing_information": [],
    "assumptions": [
      "Connected devices may operate simultaneously.",
      "Current estimates assume predominantly resistive loads.",
      "Electrical ratings are supplied by the user."
    ]
  }
}
```

### Calculation Formulas

Total device power:

P_device = power_watts * quantity

Total connected power:

P_total = sum of connected device power

Estimated current for resistive loads:

I = P_total / V

Rated power at the supplied voltage:

P_rated = V * I_rated

Rating utilization:

Utilization = (I / I_rated) * 100

### Supported Analysis Statuses

- completed
- partial
- unavailable
- not_applicable

### Supported Load Statuses

- within_rating
- near_limit
- overloaded
- unknown
- not_applicable

### Load Classification

- Below 80 percent: within_rating.
- From 80 through 100 percent: near_limit.
- Above 100 percent: overloaded.
- Insufficient information: unknown.

The 80 percent threshold is a configurable precautionary
application threshold, not a universal electrical standard.

### Calculation Requirements

- Calculate loads separately for each connection.
- Account for device quantities.
- Do not double-count connected devices.
- Do not combine unrelated connections into one rating.
- Do not assume missing device power ratings.
- Do not assume missing connection ratings.
- Do not assume missing supply voltage.
- Missing numeric results must be represented using null.
- Use known loads as a lower-bound estimate when
  some device ratings are missing.
- If the known load already exceeds the reported rating,
  report overloaded even when information is incomplete.
- Otherwise, incomplete information must not produce
  a within_rating classification.
- Round displayed calculation results to two decimal places.
- Use unrounded values for classification.
- Report calculation assumptions and missing information.
- Non-electric heating devices must not contribute
  to electrical load calculations.

### Safety Limitations

- Being within a reported current rating does not
  establish electrical safety.
- Manufacturer restrictions must be evaluated separately.
- Wiring condition, circuit protection and socket condition
  cannot be established from load calculations alone.
- The rated power value is a calculated reference,
  not a certified safe operating limit.
- Non-resistive loads may require additional information
  for accurate current calculations.

## 11. Visual Hazard Marker Specification

Visual hazard markers identify approximate regions
of interest within the uploaded room image.

### Marker Object

```json
{
  "type": "bounding_box",
  "x": 0.62,
  "y": 0.25,
  "width": 0.18,
  "height": 0.42
}
```

### Coordinate System

- All coordinates are normalized between 0 and 1.
- The origin (0, 0) is the top-left image corner.
- The bottom-right image corner is (1, 1).
- x increases from left to right.
- y increases from top to bottom.
- x and y represent the top-left corner of the marker.
- width represents the relative bounding box width.
- height represents the relative bounding box height.

### Validation Rules

- x must be between 0 and 1.
- y must be between 0 and 1.
- width must be greater than 0 and at most 1.
- height must be greater than 0 and at most 1.
- x + width must not exceed 1.
- y + height must not exceed 1.
- Invalid or unsupported markers must be returned as null.
- Non-visual hazards must use null when no reliable
  image location is available.

### Image Orientation

- The backend must normalize image orientation
  before AI analysis.
- Markers must reference the same image orientation
  and visible content used for AI analysis.
- The frontend must display the corresponding image
  without unintended rotation, cropping or distortion.

### Frontend Rendering

marker_left = x * displayed_image_width

marker_top = y * displayed_image_height

marker_width = width * displayed_image_width

marker_height = height * displayed_image_height

Marker positions must be calculated relative to the
actual rendered image area, not the outer container.

If the image uses object-fit: contain, the frontend
must account for any empty space around the image.

### Interaction Requirements

- Each marker must be associated with its hazard_id.
- Selecting a marker should reveal the related hazard.
- Selecting a visual hazard should highlight its marker.
- Non-visual hazards must remain visible in the report.
- Markers should be accessible on desktop and mobile.
- Severity must not be communicated using color alone.

### Limitations

- AI-generated marker locations are approximate.
- Markers do not represent precise object segmentation.
- Markers cannot establish exact physical distances.
- Markers must not imply professional verification.
- The absence of a marker does not establish safety.

### UI Design Freedom

The frontend developer may independently choose
marker colors, styles, icons, animations, tooltips,
cards, layouts and interaction patterns, provided
the underlying API data is represented accurately.

## 12. Hazard Verification API

### Endpoint

POST /verify

### Purpose

Allow users to answer clarification questions about
uncertain safety findings and update the existing audit
using the additional user-provided information.

### Request Body

```json
{
  "audit_id": "audit_001",
  "answers": [
    {
      "question_id": "question_001",
      "answer": "yes"
    },
    {
      "question_id": "question_002",
      "answer": "yes"
    }
  ]
}
```

### Successful Response

HTTP Status: 200 OK

```json
{
  "status": "success",
  "audit_id": "audit_001",
  "audit_status": "completed",
  "verified_at": "2026-12-17T14:05:00Z",
  "overall_risk": "critical",
  "verification_summary": {
    "questions_answered": 2,
    "hazards_confirmed": 2,
    "hazards_disputed": 0,
    "hazards_remaining_uncertain": 0
  },
  "summary": {
    "total_hazards": 4,
    "critical": 1,
    "high": 2,
    "medium": 1,
    "low": 0,
    "pending_verification": 0
  },
  "updated_hazards": [
    {
      "hazard_id": "hazard_002",
      "category": "fire",
      "title": "Combustible material near heater",
      "description": "The user reports that the curtain is within the manufacturer's minimum clearance.",
      "severity": "high",
      "confidence": "high",
      "source": "combined",
      "evidence": [
        "Curtain visible near the heating device.",
        "User reports insufficient heater clearance."
      ],
      "potential_consequences": [
        "Ignition of combustible material",
        "Fire"
      ],
      "recommendations": [
        "Switch off the heater before making adjustments.",
        "Move combustible materials away from the heater.",
        "Follow the manufacturer's minimum clearance requirements."
      ],
      "marker": {
        "type": "bounding_box",
        "x": 0.62,
        "y": 0.25,
        "width": 0.18,
        "height": 0.42
      },
      "verification_required": false,
      "finding_status": "user_confirmed",
            "rule_ids": [
        "FIRE_001"
      ]
    },
    {
      "hazard_id": "hazard_003",
      "category": "general",
      "title": "Potential trip hazard",
      "description": "A power cable appears to cross a walking area.",
      "severity": "medium",
      "confidence": "high",
      "source": "combined",
      "evidence": [
        "Cable visible across the floor.",
        "User confirms that the cable crosses a walking area."
      ],
      "potential_consequences": [
        "Tripping",
        "Accidental displacement of the heater"
      ],
      "recommendations": [
        "Route the cable away from walking areas.",
        "Do not cover the cable with rugs."
      ],
      "marker": {
        "type": "bounding_box",
        "x": 0.25,
        "y": 0.75,
        "width": 0.35,
        "height": 0.12
      },
      "verification_required": false,
      "finding_status": "user_confirmed",
      "rule_ids": [
        "GEN_001"
      ]
    }
  ],
  "remaining_questions": [],
  "limitations": [
    "Verification depends on user-reported information.",
    "User confirmation is not professional verification.",
    "The audit does not certify room safety."
  ]
}
```

### Supported Question Types

The current HeatSafe API supports only:

- single_choice

Other question types are not supported in the current version.

### Answer Format

The answer must be a string matching one of the
question's allowed option values:

- "yes": confirms the reported finding.
- "no": disputes the reported finding.
- "unknown": preserves uncertainty.

The answers array must contain at least one answer.

Duplicate question IDs, unknown question IDs and
unsupported answer values are rejected.

Users may answer a subset of the available questions.
Unanswered required questions remain pending.

### Verification Processing

1. Authenticate the user and validate the request.
2. Retrieve the audit from DynamoDB and validate ownership.
3. Validate question IDs and allowed answer values.
4. Associate each answer with its related hazard.
5. Interpret the answer as confirmation, dispute or uncertainty.
6. Update hazard evidence, confidence and finding status
   where applicable.
7. Preserve existing severity and recommendations.
8. Recalculate the overall risk and summary counts.
9. Determine the remaining clarification questions
   and updated audit status.
10. Persist the updated audit in DynamoDB using
    optimistic concurrency control.
11. Return the updated findings to the frontend.

### Verification Rules

- A "yes" answer changes the finding status to
  user_confirmed and clears its verification requirement.
- A "no" answer changes the finding status to
  user_disputed and clears its verification requirement.
- An "unknown" answer preserves uncertainty and keeps
  the clarification question pending.
- User-disputed findings are not automatically resolved.
- Verification does not reduce hazard severity.
- Existing recommendations remain unchanged.
- Critical warnings remain visible when uncertainty
  or conflicting evidence persists.
- Original AI evidence is preserved within the hazard.
- User confirmation is not independent professional
  verification.
- Verification does not certify room safety.


### Audit Status Rules

- awaiting_verification: required clarification
  questions remain unanswered or unresolved.
- completed: no further required clarification
  is pending.

A completed audit does not mean that the room
is safe or that every finding is confirmed.

### Response Requirements

- updated_hazards contains complete hazard objects
  for findings changed during verification.
- Unchanged hazards remain part of the existing audit.
- The frontend must replace matching hazard objects
  using hazard_id.
- The frontend must update overall_risk, audit_status
  and summary using the returned values.
- remaining_questions contains outstanding
  clarification question objects.
- The frontend may retrieve the complete updated
  audit using GET /audit/{id}.

### Error Response

HTTP Status: 400 Bad Request

```json
{
  "status": "error",
  "error_code": "INVALID_ANSWER",
  "message": "One or more verification answers are invalid."
}
```

HTTP Status: 404 Not Found

```json
{
  "status": "error",
  "error_code": "AUDIT_NOT_FOUND",
  "message": "The requested audit could not be found."
}
```

## 13. Before-and-After Reassessment API

### Endpoint

POST /reassess

### Purpose

Perform a new safety assessment after the user has
made corrective changes and compare the updated
findings against the previous audit.

### Request Body

```json
{
  "audit_id": "audit_001",
  "object_key": "uploads/user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/upload_22222222222222222222222222222222/living_room_after.jpg",
  "room": {
    "room_type": "bedroom",
    "room_size": "medium"
  },
  "heating_devices": [
    {
      "device_id": "device_001",
      "device_type": "electric_room_heater",
      "device_name": "Room Heater",
      "power_watts": 2000,
      "quantity": 1,
      "connection_type": "wall_socket",
      "connection_id": "connection_002",
      "used_while_sleeping": false
    }
  ],
  "electrical": {
    "supply_voltage": 230,
    "connections": [
      {
        "connection_id": "connection_002",
        "connection_type": "wall_socket",
        "rated_current_amps": 16,
        "other_connected_devices": []
      }
    ]
  },
  "ventilation": {
    "windows_present": true,
    "windows_open": false,
    "exhaust_fan_present": false,
    "room_closed_during_heating": true,
    "carbon_monoxide_alarm_present": null
  },
  "corrective_actions": [
    {
      "hazard_id": "hazard_001",
      "action_taken": "Removed the overloaded extension board and connected the heater according to manufacturer requirements."
    },
    {
      "hazard_id": "hazard_002",
      "action_taken": "Moved the curtain away from the heater."
    }
  ]
}
```

### Successful Response

HTTP Status: 200 OK

```json
{
  "status": "success",
  "reassessment_id": "reassessment_001",
  "original_audit_id": "audit_001",
  "new_audit_id": "audit_002",
  "audit_status": "awaiting_verification",
  "created_at": "2026-12-17T14:20:00Z",
  "comparison": {
  "before": {
    "audit_id": "audit_001",
    "object_key": "uploads/user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/upload_11111111111111111111111111111111/living_room.jpg",
    "overall_risk": "critical",
    "total_hazards": 4,
    "critical": 1,
    "high": 2,
    "medium": 1,
    "low": 0
  },
  "after": {
    "audit_id": "audit_002",
    "object_key": "uploads/user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/upload_22222222222222222222222222222222/living_room_after.jpg",
    "overall_risk": "critical",
    "total_hazards": 4,
    "critical": 1,
    "high": 2,
    "medium": 1,
    "low": 0
  },
  "changes": {
    "addressed_hazards": 0,
    "remaining_hazards": 0,
    "new_hazards": 0,
    "uncertain_hazards": 4,
    "hazard_count_change": 0,
    "risk_trend": "undetermined"
  }
},
  "hazard_comparison": [
  {
    "previous_hazard_id": "hazard_001",
    "current_hazard_id": "hazard_005",
    "title": "Extension board overload",
    "previous_severity": "critical",
    "current_severity": "critical",
    "comparison_status": "uncertain",
    "evidence": [
      "The heater is now reported as connected to a wall socket.",
      "Updated estimated current: 8.70 A.",
      "Updated reported connection rating: 16 A."
    ],
    "message": "The connection identity and type have changed. Resolution of the previous overload cannot be established automatically."
  },
  {
    "previous_hazard_id": "hazard_004",
    "current_hazard_id": "hazard_006",
    "title": "Unsafe heater connection",
    "previous_severity": "high",
    "current_severity": "high",
    "comparison_status": "uncertain",
    "evidence": [
      "The heater is no longer reported as connected through an extension board."
    ],
    "message": "The previous finding is retained until sufficient resolution evidence is available."
  },
  {
    "previous_hazard_id": "hazard_002",
    "current_hazard_id": "hazard_007",
    "title": "Combustible material near heater",
    "previous_severity": "high",
    "current_severity": "high",
    "comparison_status": "uncertain",
    "evidence": [
      "The user reports moving the curtain away from the heater.",
      "Exact manufacturer clearance cannot be established from the image."
    ],
    "message": "Additional verification is required."
  },
  {
    "previous_hazard_id": "hazard_003",
    "current_hazard_id": "hazard_008",
    "title": "Potential trip hazard",
    "previous_severity": "medium",
    "current_severity": "medium",
    "comparison_status": "uncertain",
    "evidence": [
      "A similar cable hazard appears in the updated assessment."
    ],
    "message": "Matching safety rules alone cannot establish that this is the same physical hazard."
  }
],
  "limitations": [
    "Comparisons depend on image quality and user-reported information.",
    "An addressed finding is not a professional safety certification.",
    "Hazards outside the visible image may remain undetected.",
    "Electrical calculations cannot establish wiring or socket safety."
  ]
}
```

### Updated Audit Report

The new audit must contain the complete audit response
defined in Sections 9 and 10.

The frontend retrieves this report using:

GET /audit/{new_audit_id}

The updated report includes hazards, markers,
electrical analysis, recommendations and
clarification questions.

### Supported Comparison Statuses

- addressed
- remaining
- new
- uncertain

### Supported Risk Trends

- improved
- unchanged
- worsened
- undetermined

### Comparison Rules

- addressed: available evidence supports that the
  previously identified hazard condition is no
  longer present.
- remaining: the previous hazard is still indicated
  by the available evidence.
- new: a hazard is identified that was not present
  in the previous audit findings.
- uncertain: available evidence is insufficient
  to determine whether the hazard was addressed.

### Hazard Matching Requirements

- The current implementation identifies candidate
  matches using shared safety rule IDs.
- Matching rule IDs alone cannot establish that
  two findings represent the same physical hazard.
- Candidate matches are conservatively classified
  as uncertain.
- Do not match hazards using titles alone.
- Hazard IDs are not assumed to remain identical
  across different audits.
- Previous and current hazard IDs are recorded
  separately.
- New hazards have a null previous_hazard_id.
- Addressed hazards may have a null current_hazard_id.
- Unresolved previous hazards are retained in the
  updated assessment when necessary.
- Retained hazards receive new hazard IDs.
- Previous image markers must not be reused for
  retained hazards on the updated image.
- Ambiguous matches remain uncertain.

### Resolution Evidence Requirements

The current implementation supports automatic
resolution of electrical overload findings (ELEC_001)
when all of the following conditions are satisfied:

- The original affected connection can be uniquely
  identified.
- The updated connection has the same connection ID
  and connection type.
- The updated electrical analysis is complete.
- The updated connection calculation is complete.
- The updated load status is within_rating.
- The estimated current and reported connection
  rating are available.

Resolution is based on updated user-reported
electrical information, not independent inspection.

Other previous findings remain uncertain unless
supported by implemented resolution evidence.

A changed connection ID or connection type does
not automatically establish resolution.

### Risk Trend Rules

Risk trends are calculated by comparing the highest
active severity levels of the previous and updated
audits.

The severity order from lowest to highest is:

- no_hazards_detected
- low
- medium
- high
- critical

A comparable risk trend requires:

- A complete previous assessment.
- A complete updated assessment.
- No uncertain hazard comparisons.
- Comparable overall risk classifications.

When these conditions are satisfied:

- improved: the updated overall risk is lower.
- unchanged: the overall risk remains the same.
- worsened: the updated overall risk is higher.

Otherwise, the risk trend is undetermined.

An undetermined overall risk classification cannot
be used as an ordered severity level.

A reduction in hazard count alone does not establish
an improved risk trend.

Newly identified and unresolved hazards must remain
visible in the updated report.

An improved risk trend does not certify room safety.

### Backend Processing

1. Authenticate the user and validate the request.
2. Retrieve the previous audit and validate ownership.
3. Validate ownership of the updated image object key.
4. Retrieve and validate the uploaded image.
5. Perform Bedrock visual analysis.
6. If Bedrock analysis fails, continue with available
   user-reported information and safety rules while
   explicitly documenting the missing visual assessment.
7. Recalculate electrical loads.
8. Apply the documented safety rules.
9. Generate the updated safety assessment.
10. Identify candidate matches between previous
    and current findings.
11. Evaluate supported resolution evidence.
12. Classify hazard changes and retain unresolved
    previous findings where necessary.
13. Recalculate risk, hazard counts and clarification
    questions.
14. Generate the comparison summary and risk trend.
15. Create a new audit record with a unique audit ID.
16. Atomically store the new audit and reassessment
    result and update the previous audit's
    reassessment history in DynamoDB.
17. Preserve the previous audit's original findings.
18. Return the comparison response.

Invalid or unsupported images are rejected rather
than processed using the visual-analysis fallback.

Optimistic concurrency control prevents conflicting
updates to the previous audit.

The new audit can be retrieved using
GET /audit/{new_audit_id}.

### Input Validation

- audit_id is required.
- object_key is required.
- The previous audit must exist and be authorized.
- The new image must belong to the authorized upload scope.
- The new image must use a different object key.
- Updated room and device information must follow
  the initial audit request specification.
- corrective_actions may be an empty array.
- Corrective action hazard IDs must reference
  findings from the previous audit.
- User-reported corrective actions must not
  automatically mark hazards as addressed.

### Safety Requirements

- Do not classify a hazard as addressed solely
  because it is absent from the new image.
- Account for changes in camera angle,
  visibility, lighting and image quality.
- Do not infer exact distances from images.
- Do not claim that all risks have been eliminated.
- Preserve uncertainty when evidence is incomplete.
- Preserve previous audit results for comparison.
- Do not generate arbitrary numerical safety scores.
- Reassessment must not certify that a room is safe.

### Error Response

HTTP Status: 400 Bad Request

```json
{
  "status": "error",
  "error_code": "INVALID_REASSESSMENT",
  "message": "The reassessment request is invalid."
}
```

HTTP Status: 404 Not Found

```json
{
  "status": "error",
  "error_code": "AUDIT_NOT_FOUND",
  "message": "The previous audit could not be found."
}
```

## 14. Retrieve Audit API

### Endpoint

GET /audit/{id}

### Purpose

Retrieve an existing safety audit, including its
latest findings, electrical analysis, verification
status and recommendations.

### Example Request

GET /audit/audit_001

### Request Body

No request body is required.

### Successful Response

HTTP Status: 200 OK

The response contains the complete audit object
defined in Sections 9 and 10, including:

- status
- audit_id
- audit_status
- created_at
- updated_at
- object_key
- image_access
- overall_risk
- summary
- hazards
- electrical_analysis
- clarification_questions
- limitations
- reassessment_history

The updated_at field uses ISO 8601 UTC format.

### Image Access

The initial audit response and retrieved audit
response must include an image_access object.

```json
{
  "image_access": {
    "view_url": "https://example-presigned-s3-view-url",
    "expires_in": 300
  }
}
```

- view_url is a temporary presigned GET URL.
- The URL references the exact stored S3 object version
  used for the audit.
- The S3 bucket must remain private.
- The displayed image must correspond to the
  orientation and content used for AI analysis.
- Expired image URLs can be refreshed by retrieving
  the audit again.
- Temporary URLs must not be stored permanently
  in DynamoDB or publicly shared.

### Reassessment History

```json
{
  "reassessment_history": [
    {
      "reassessment_id": "reassessment_001",
      "new_audit_id": "audit_002",
      "created_at": "2026-12-17T14:20:00Z",
      "risk_trend": "undetermined"
    }
  ]
}
```

If no reassessment exists, return an empty array.
The history contains up to the latest 50 reassessments.

### Backend Processing

1. Validate the audit ID.
2. Validate the caller's authorization.
3. Retrieve the audit from DynamoDB.
4. Retrieve the latest verification information.
5. Generate a temporary image viewing URL.
6. Return the public audit response without internal storage metadata.

### Response Requirements

- Return the latest stored version of the audit.
- Do not perform another Bedrock analysis.
- Preserve the original audit history.
- Return all active findings and outstanding questions.
- Return empty arrays when no corresponding records exist.
- Never expose internal AWS credentials or storage details
  beyond the authorized object key and temporary URL.

### Error Response

HTTP Status: 404 Not Found

```json
{
  "status": "error",
  "error_code": "AUDIT_NOT_FOUND",
  "message": "The requested audit could not be found."
}
```

HTTP Status: 500 Internal Server Error

```json
{
  "status": "error",
  "error_code": "AUDIT_RETRIEVAL_FAILED",
  "message": "Unable to retrieve the audit at this time."
}
```

## 15. Common Error Handling

### Standard Error Response

All backend-generated API errors must follow a
consistent JSON structure.

```json
{
  "status": "error",
  "error_code": "INVALID_REQUEST",
  "message": "The submitted request is invalid.",
  "details": [
    {
      "field": "heating_devices[0].power_watts",
      "message": "Power must be a positive number or null."
    }
  ],
  "request_id": "request_001",
  "retryable": false
}
```

### Error Fields

- status: always "error".
- error_code: machine-readable error identifier.
- message: user-friendly error description.
- details: array of additional error information; empty when unavailable.
- request_id: optional request tracking identifier.
- retryable: boolean indicating whether
  retrying may succeed.

The status, error_code and message fields are required.

Earlier endpoint-specific error examples use the
minimal required response format.

### Supported Error Codes

| Error Code | HTTP Status |
|------------|-------------|
| INVALID_REQUEST | 400 |
| INVALID_FILE | 400 |
| INVALID_ANSWER | 400 |
| INVALID_REASSESSMENT | 400 |
| UNAUTHORIZED | 401 |
| ACCESS_DENIED | 403 |
| AUDIT_NOT_FOUND | 404 |
| ROUTE_NOT_FOUND | 404 |
| IMAGE_NOT_FOUND | 404 |
| AUDIT_CONFLICT | 409 |
| FILE_TOO_LARGE | 413 |
| UNSUPPORTED_IMAGE_TYPE | 415 |
| RATE_LIMIT_EXCEEDED | 429 |
| INTERNAL_ERROR | 500 |
| AUDIT_RETRIEVAL_FAILED | 500 |
| STORAGE_ERROR | 500 |
| AI_ANALYSIS_FAILED | 502 |
| INVALID_AI_RESPONSE | 502 |
| SERVICE_UNAVAILABLE | 503 |
| ANALYSIS_TIMEOUT | 504 |

The table includes current and reserved error codes.
Not every listed code is emitted by the current Lambda
implementation.

API Gateway, S3 and network errors may use a different
response format.

### Example AI Service Error

The following illustrates a service-unavailable error.
In the current audit implementation, recoverable Bedrock
analysis failures normally produce an incomplete report
rather than this error response. Invalid images are rejected.

HTTP Status: 503 Service Unavailable

```json
{
  "status": "error",
  "error_code": "SERVICE_UNAVAILABLE",
  "message": "The AI analysis service is temporarily unavailable. Please try again later.",
  "details": [],
  "request_id": "request_002",
  "retryable": true
}
```

### Backend Error Handling Requirements

- Validate requests before processing.
- Return appropriate HTTP status codes.
- Catch and handle AWS service exceptions.
- Validate Bedrock-generated JSON.
- Never expose stack traces to the frontend.
- Never expose AWS credentials or secrets.
- Never log presigned URLs or raw room images.
- Use request IDs for troubleshooting.
- Log technical errors securely.
- Apply rate limits and request size restrictions.
- Do not return fabricated audit results after
  an AI service failure.
- Disclose incomplete analysis when returning
  a partial safety report.

### Frontend Error Handling Requirements

- Display clear user-friendly error messages.
- Preserve entered form data after recoverable errors.
- Highlight invalid form fields when details are provided.
- Display loading states during API requests.
- Prevent accidental duplicate submissions.
- Handle network failures and expired upload URLs.
- Allow appropriate retry actions.
- Do not automatically retry failed audit creation
  requests unless duplicate processing is prevented.
- Do not expose raw technical error messages.
- Do not interpret an API failure as a safe audit result.
- Handle non-JSON errors generated by API Gateway,
  S3 or network infrastructure.

### Loading States

The frontend may display the following user-facing
processing states:

- Preparing image upload
- Uploading room image
- Analyzing room safety
- Preparing safety report
- Updating verification
- Performing reassessment
- Retrieving audit report

These are frontend display states and do not represent
real-time backend progress unless explicitly supported
by a future API.

### Safety Requirements

- Failed analysis must never be displayed as
  no hazards detected.
- Missing information must not be interpreted
  as evidence of safety.
- Existing critical warnings must remain visible
  if verification or reassessment fails.
- Users must be informed when analysis is incomplete.
