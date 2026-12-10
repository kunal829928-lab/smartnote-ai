# SmartNote AI — API Contract

## 1. POST /analyze

**Request JSON:**
```json
{
  "notes": "Raw lecture notes text here (max 10,000 characters)"
}
```

**Response JSON (200 OK):**
```json
{
  "id": "uuid-or-int",
  "created_at": "2026-12-10T10:00:00Z",
  "title": "Short Title of the Notes",
  "summary": "2-3 sentence concise summary.",
  "key_points": [
    "Key point 1",
    "Key point 2"
  ],
  "quiz_questions": [
    {
      "question": "What is the main concept?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer_index": 0,
      "explanation": "Why Option A is correct."
    }
  ]
}
```

## 2. GET /history

**Response JSON (200 OK):**
Returns a JSON array of the last 10 saved objects using the exact same structure as `POST /analyze`.

## 3. Error Response (400 / 422 / 500)
```json
{
  "error": "Short, human-readable error message for the frontend banner."
}
```
