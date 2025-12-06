import random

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
    2. If no hit, Mock LLM response (or Real API if configured).
    """
    question_lower = question.lower()
    
    # 1. Local Search
    for entry in LOCAL_KB:
        for keyword in entry['keywords']:
            if keyword in question_lower:
                return {"source": "local_kb", "answer": entry['answer']}
    
    # 2. LLM Fallback (Mocked for stability)
    # In a real app, you would call OpenAI here.
    fallback_responses = [
        "That's an interesting culinary question! Our chefs are trained in French and Italian techniques.",
        "I'm not 100% sure, but our Manager Williams usually handles those inquiries.",
        "Based on my knowledge, we prioritize fresh ingredients above all else."
    ]
    return {"source": "llm_fallback", "answer": random.choice(fallback_responses)}

def generate_menu_description(ingredients):
    """
    Chef Tool: Takes raw ingredients and makes them sound fancy.
    """
    adjectives = ["Succulent", "Aromatic", "Hand-crafted", "Delightful", "Savory"]
    methods = ["seared to perfection", "tossed gently", "infused with passion", "slow-cooked"]
    
    desc = f"{random.choice(adjectives)} blend of {ingredients}, {random.choice(methods)} for a truly unforgettable experience."
    return desc