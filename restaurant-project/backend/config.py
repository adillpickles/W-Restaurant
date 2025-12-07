import os

class Config:
    # Security Keys
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'super-secret-capstone-key-2025'
    JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY') or 'jwt-secret-key-change-this'
    
    # Database (SQLite)
    basedir = os.path.abspath(os.path.dirname(__file__))
    SQLALCHEMY_DATABASE_URI = 'sqlite:///' + os.path.join(basedir, 'restaurant.db')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # JWT Configuration - Allow integer user IDs as subject
    JWT_DECODE_OPTIONS = {
        'verify_sub': False  # Disable strict subject type validation
    }
    
    # AI Configuration
    # Toggle this to False to use "Mock AI" (Free/Safe for demos)
    # Toggle to True if you put a real API key in .env
    USE_REAL_AI = False