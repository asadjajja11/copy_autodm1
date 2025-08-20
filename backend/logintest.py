import requests
import json

url = "http://127.0.0.1:8000/api/instagram/connect"

data = {
    "user_id": "b7OlYJqFWmU9iQzK01DIRHBmrQk2",
    "campaign_id": "test2",
    "username": "sameer.__.x",
    "password": "Sameerinsta331"
}

response = requests.post(url, json=data)

print("Status:", response.status_code)
print("Response:", json.dumps(response.json(), indent=2))
