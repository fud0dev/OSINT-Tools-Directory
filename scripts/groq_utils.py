from groq import Groq
import time
import json

PREFERRED_MODELS = [
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
]


def _pick_fallback_model(client, failed_models):
    """Queries Groq's active models list and picks a usable text chat model."""
    try:
        models = client.models.list().data
        excluded_substrings = ("whisper", "tts", "guard", "safeguard", "prompt-guard", "orpheus")
        for m in models:
            mid = m.id
            if mid in failed_models:
                continue
            if any(bad in mid.lower() for bad in excluded_substrings):
                continue
            return mid
    except Exception as exc:
        print(f"Could not list Groq models: {exc}")
    return None


def get_tool_analysis(api_key, repo_info):
    """
    Analyzes an OSINT tool using Groq to summarize, categorize and tag it in English.
    repo_info should be a dict with: 'name', 'url', 'description'
    """
    if not api_key:
        return None

    client = Groq(api_key=api_key)

    prompt = f"""
    You are a cybersecurity and OSINT expert. Your task is to analyze a tool found on GitHub or the web and format it for a professional directory.
    
    TOOL INFORMATION:
    Name: {repo_info.get('name')}
    URL: {repo_info.get('url')}
    Original description: {repo_info.get('description')}
    
    TASKS:
    1. Write a concise, professional description in English (maximum 2 sentences).
    2. Categorize the tool into ONE of these categories: [GitHub, LinkedIn, Instagram, Twitter, Facebook, Snapchat, Reddit, Pinterest, General OSINT, Other].
    3. Suggest 3 short tags in English.

    RULE: Return ONLY a JSON object with this exact structure:
    {{
        "nombre": "name",
        "descripcion_en": "concise English description",
        "categoria": "Chosen category",
        "tags": ["tag1", "tag2", "tag3"]
    }}
    """

    candidates = list(PREFERRED_MODELS)
    failed_models = set()

    while candidates:
        model_id = candidates.pop(0)
        for attempt in range(3):
            try:
                chat_completion = client.chat.completions.create(
                    messages=[{"role": "user", "content": prompt}],
                    model=model_id,
                    response_format={"type": "json_object"},
                )
                return json.loads(chat_completion.choices[0].message.content)
            except Exception as e:
                err_str = str(e)
                if "model_not_found" in err_str or "404" in err_str:
                    print(f"Model {model_id} unavailable (404), trying fallback...")
                    failed_models.add(model_id)
                    if not candidates:
                        fallback = _pick_fallback_model(client, failed_models)
                        if fallback:
                            candidates.append(fallback)
                    break
                time.sleep(2 ** attempt)
                print(f"Groq error with {model_id} (Attempt {attempt + 1}): {err_str}")

    return None
