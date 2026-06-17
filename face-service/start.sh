#!/bin/bash
# Inicia el microservicio de reconocimiento facial
# Requiere: pip install -r requirements.txt
cd "$(dirname "$0")"
echo "Iniciando Face Recognition Service en http://localhost:5000"
python face_server3.py
