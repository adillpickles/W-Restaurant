from app import create_app, db
from flask_migrate import Migrate  # <-- Add this import

app = create_app()
migrate = Migrate(app, db)  # <-- Add this line

if __name__ == '__main__':
    # Context allows us to access the DB before the first request
    with app.app_context():
        # Creates tables if they don't exist yet
        db.create_all()
        print("Database tables verified.")
    
    # Debug=True allows auto-reload when you change code
    app.run(debug=True, port=5000)