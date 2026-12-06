#!/bin/bash
# Uruchamia śpiewnik na tym Macu i pokazuje adres do otwarcia na telefonie (ta sama sieć Wi-Fi).
cd "$(dirname "$0")"
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
echo "Śpiewnik działa:"
echo "  na tym komputerze:  http://localhost:8000"
[ -n "$IP" ] && echo "  na telefonie (Wi-Fi): http://$IP:8000"
echo "Zamknij to okno, aby zatrzymać."
open "http://localhost:8000"
python3 -m http.server 8000
