from groq import Groq
import os
import time
import random
import json

def get_tool_analysis(api_key, repo_info):
    """
    Analyzes an OSINT tool using Groq to translate, categorize and define risk.
    repo_info should be a dict with: 'name', 'url', 'description', 'full_text'
    """
    if not api_key:
        return None
        
    client = Groq(api_key=api_key)
    model_id = "llama-3.3-70b-versatile"
    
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
    
    max_retries = 3
    for attempt in range(max_retries):
        try:
            chat_completion = client.chat.completions.create(
                messages=[{"role": "user", "content": prompt}],
                model=model_id,
                response_format={"type": "json_object"}
            )
            return json.loads(chat_completion.choices[0].message.content)
            
        except Exception as e:
            time.sleep(2 ** attempt)
            print(f"Groq error (Attempt {attempt+1}): {str(e)}")
                
    return None
