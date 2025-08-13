# logintest.py
import requests
import json

# Define the data payload
data = {
    "user_id": "wcnHVyQPpAOIaiucC3Yovtd8aT02",
    "campaign_id": "Path B",
    "username": "cadre.pk",
    "password": "Billionare_youngs9016"
}

# Define the URL of your FastAPI endpoint
url = "http://127.0.0.1:8000/api/instagram/connect"

try:
    # Send the POST request
    response = requests.post(url, json=data)

    # Print the response status code and content
    response.raise_for_status()  # Raise an exception for bad status codes (4xx or 5xx)
    print("Status Code:", response.status_code)
    print("Response JSON:", json.dumps(response.json(), indent=4))

except requests.exceptions.RequestException as e:
    print(f"An error occurred: {e}")