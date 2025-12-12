# cs322-project
# Introduction
Our project is a full-stack restaurant management system built to mimic how a real restaurant operates day-to-day. It supports multiple user roles, such as customer, VIP, manager, chef, and delivery driver, each with their own permissions and workflows. Users can register and log in, place and manage orders, receive and give ratings, and interact with systems like warnings, blacklisting, and employee management. We designed the system to handle full CRUD operations across its features, creating a smooth and realistic restaurant experience from both the customer and staff perspectives.

The system uses React.js on the frontend and Flask on the backend, allowing us to separate the user interface from the server logic while keeping the development process clean and modular. We rely on Axios for communicating with our API, JWT for secure authentication, SQLite for our database, and TailwindCSS for styling.

## Packages & platforms used:
Frontend: Node.js, React, Axios, React Router, TailwindCSS

Backend: Python, Flask, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-Cors, Werkzeug, Ollama, Python-dotenv, Better-profanity

Database: Flask-SQLAlchemy

## System Installation & Running Instructions
To set up the system, first install all backend modules by running the requirements.txt file inside the backend folder. After installing the dependencies, run seed.py to load the default accounts and data into the database. Then run run.py to start the backend server.

For the frontend, install Node.js, go into the frontend folder, and run npm install to download all required packages. After the installation finishes, start the frontend with npm start.

For Mac users: If the backend fails to start because port 5000 is already in use, turn off AirPlay Receiver in System Settings.
