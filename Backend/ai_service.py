import json
import os
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

load_dotenv()

MAX_NOTES_LENGTH = 10000
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

# Automatically reads GEMINI_API_KEY from your local .env file
client = genai.Client()


class QuizQuestion(BaseModel):
    question: str = Field(description="A clear multiple-choice question from the notes.")
    options: list[str] = Field(description="Exactly 4 answer choices.")
    answer_index: int = Field(description="0-based index (0 to 3) of the correct option.")
    explanation: str = Field(description="Short explanation of why that answer is right.")


class NoteAnalysis(BaseModel):
    title: str = Field(description="Short, descriptive title for the lecture notes.")
    summary: str = Field(description="Concise 2-3 sentence summary of the notes.")
    key_points: list[str] = Field(description="3 to 6 key takeaways.")
    quiz_questions: list[QuizQuestion] = Field(description="3 multiple-choice quiz questions.")


def analyze_notes(notes: str) -> dict:
    cleaned = notes.strip()
    if not cleaned:
        raise ValueError("Notes cannot be empty.")
    if len(cleaned) > MAX_NOTES_LENGTH:
        raise ValueError(f"Notes exceed the {MAX_NOTES_LENGTH}-character limit.")

    prompt = (
        "Analyze these lecture notes and return a title, a 2-3 sentence summary, "
        "key points, and 3 multiple-choice quiz questions.\n\n"
        f"NOTES:\n{cleaned}"
    )

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=NoteAnalysis,
        ),
    )

    parsed = response.parsed or NoteAnalysis.model_validate_json(response.text)
    return parsed.model_dump()


if __name__ == "__main__":
    sample_notes = (
        "Photosynthesis is the process plants use to convert sunlight, water, and CO2 "
        "into glucose and oxygen. It happens inside chloroplasts using chlorophyll. "
        "There are two main stages: light-dependent reactions in the thylakoid membranes, "
        "and the Calvin cycle in the stroma."
    )
    output = analyze_notes(sample_notes)
    print(json.dumps(output, indent=2))