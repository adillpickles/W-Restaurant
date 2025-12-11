import random
from app.models import KnowledgeBase
from ollama import Client
api_key = '038f3af44b2749e5a45f53428fb8145b.trULo40GtChSqEjY1CvFHUaH'
# the Ollama key is free and is subject to encryption/deletion/change after release
client = Client(
    host="https://ollama.com",
    headers={'Authorization': 'Bearer ' + api_key}
)

# Mock "Local Knowledge Base" for the Chatbot
LOCAL_KB = [
    {"keywords": ["vegan", "vegetarian"], "answer": "Yes! We have the Spicy Truffle Pasta which can be made without cream, and our Garden Salad."},
    {"keywords": ["hours", "open", "time"], "answer": "We are open from 11 AM to 11 PM every day."},
    {"keywords": ["refund", "money"], "answer": "Refunds are processed by the Manager within 24 hours. Check your Wallet tab."},
    {"keywords": ["delivery", "area"], "answer": "We deliver to all of NYC."},
]

def get_ai_chat_response(question):
    """
    1. Search Local KB.
    2. If no hit, delegate to LLM
    """
    question_lower = question.lower()
    
    # 1. Local Search (Database)
    # Fetch all entries from DB
    kb_entries = KnowledgeBase.query.all()
    
    for entry in kb_entries:
        # Keywords are stored as string "tag1, tag2", so split them
        keywords = [k.strip().lower() for k in entry.keywords.split(',')]
        for k in keywords:
            if k in question_lower:
                return {"source": "local_kb", "answer": entry.answer}
    
    # 2. LLM Fallback (Mocked for stability)
    # In a real app, you would call OpenAI here.
    '''fallback_responses = [
        "That's an interesting culinary question! Our chefs are trained in French and Italian techniques.",
        "I'm not 100% sure, but our Manager Williams usually handles those inquiries.",
        "Based on my knowledge, we prioritize fresh ingredients above all else."
    ]'''

    messages=[
            {"role": "system", "content": "You are a helpful AI assistant for an online restaurant."},
            {"role": "user", "content": question}]

    response = ""
    for part in client.chat('gpt-oss:120b', messages=messages, stream=True):
        response += part['message']['content']
    #print('Question:', question, '\nResponse from Ollama:', response)
    return {"source": "llm_fallback", "answer": response}

def generate_menu_description(ingredients):
    """
    Chef Tool: Takes raw ingredients and makes them sound fancy.
    """
    #adjectives = ["Succulent", "Aromatic", "Hand-crafted", "Delightful", "Savory"]
    #methods = ["seared to perfection", "tossed gently", "infused with passion", "slow-cooked"]
    
    #desc = f"{random.choice(adjectives)} blend of {ingredients}, {random.choice(methods)} for a truly unforgettable experience."

    messages=[
        {"role": "system", "content": "You are a helpful AI assistant who helps chefs in the restaurant briefly "
                                      "describe their dishes to the customers based on ingredients."},
        {"role": "user", "content": "The dish includes "+ingredients}]

    desc = ""
    for part in client.chat('gpt-oss:120b', messages=messages, stream=True):
        desc += part['message']['content']

    return desc

def summarize_reviews(review_texts):
    """
    Input: List of strings (reviews).
    Output: Bulleted Pros & Cons list.
    """
    if not review_texts:
        return "No reviews available to summarize."
        
    # Combine reviews into one block of text (limit to last 10 to save tokens/time)
    combined_text = "\n".join(review_texts[-10:])
    
    messages = [
        {"role": "system", "content": "You are a helpful culinary assistant. Read the following customer reviews for a dish and provide a brief summary in two sections: 'Pros' and 'Cons'. Keep it short and punchy."},
        {"role": "user", "content": f"Here are the reviews:\n{combined_text}"}
    ]

    summary = ""
    try:
        for part in client.chat('gpt-oss:120b', messages=messages, stream=True):
            summary += part['message']['content']
    except Exception as e:
        return "AI Summary unavailable right now."
        
    return summary