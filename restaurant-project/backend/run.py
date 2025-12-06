from app import create_app, db

app = create_app()

if __name__ == '__main__':
    # Context allows us to access the DB before the first request
    with app.app_context():
        # Creates tables if they don't exist yet
        db.create_all()
        print("Database tables verified.")
    
    # Debug=True allows auto-reload when you change code
    app.run(debug=True, port=5000)