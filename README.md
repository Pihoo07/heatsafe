# HeatSafe

### Smarter Heating. Safer Homes.

HeatSafe is an AI-powered winter home safety auditor that combines multimodal artificial intelligence, electrical load analysis and intelligent safety rules to identify potential household heating hazards and provide personalized corrective recommendations.

**[Explore HeatSafe](https://heatsafe.amplify.app/)**

## Problem Statement

During winter, increased dependence on heating appliances introduces several household safety risks:

- Electrical overload caused by high-power appliances and underrated connections.
- Fire hazards arising from heaters placed near combustible materials.
- Carbon monoxide risks associated with indoor combustion.
- Inadequate ventilation and unsafe heating practices.
- Burn hazards and improper appliance placement.

Conventional safety guidelines are often generic, making it difficult for individuals to identify hazards specific to their surroundings and take appropriate preventive measures.

## Our Solution

HeatSafe transforms generic safety guidelines into personalized, actionable safety assessments by analyzing room photographs, heating appliance specifications, electrical connections and ventilation conditions.

The platform integrates AI-powered visual intelligence with deterministic engineering calculations and documented safety rules to deliver a comprehensive preliminary assessment of household heating environments.

## How HeatSafe Addresses the Problem

- **AI-Powered Hazard Detection:** Analyzes room photographs to identify potential fire hazards, unsafe heater placement and other visible safety concerns.

- **Electrical Load Analysis:** Calculates total connected power, estimated current, rated connection capacity and utilization to identify potential electrical overloads.

- **Intelligent Safety Assessment:** Evaluates heating practices, appliance specifications and ventilation conditions to identify electrical, fire and carbon monoxide risk factors.

- **Visual Hazard Mapping:** Highlights approximate locations of identified hazards within uploaded room photographs.

- **Risk Classification:** Categorizes findings by severity to help users prioritize corrective actions.

- **Personalized Corrective Measures:** Provides context-specific recommendations based on identified hazards and reported environmental conditions.

- **Interactive Verification:** Enables users to confirm, dispute or clarify uncertain findings.

- **Continuous Reassessment:** Evaluates updated photographs and specifications following corrective actions, distinguishing addressed, remaining, uncertain and newly identified hazards.

## Technology Stack

### Frontend

- React.js
- JavaScript
- Vite
- Tailwind CSS
- Axios
- React Router
- Lucide React

### Backend

- Python 3.13
- Boto3
- Pillow
- REST-style APIs
- JSON-based safety rule engine

### AWS Cloud Infrastructure

| AWS Service | Purpose |
|---|---|
| Amazon Bedrock | Multimodal AI and visual hazard analysis |
| AWS Lambda | Serverless backend processing |
| Amazon API Gateway | API management and request routing |
| Amazon S3 | Secure room image storage |
| Amazon DynamoDB | Audit records and reassessment history |
| Amazon Cognito | User authentication and authorization |
| AWS Amplify | Frontend deployment and hosting |
| AWS IAM | Resource permissions and access management |
| Amazon CloudWatch | Application monitoring and logging |
| AWS SAM & CloudFormation | Infrastructure provisioning and deployment |

## What Makes HeatSafe Different?

HeatSafe goes beyond conventional AI image analysis by integrating visual intelligence, deterministic electrical calculations, documented safety rules and human verification into a continuous safety assessment platform.

Rather than relying entirely on AI-generated conclusions, HeatSafe combines multiple sources of evidence to deliver explainable recommendations while acknowledging uncertainty and avoiding unsupported safety assurances.

