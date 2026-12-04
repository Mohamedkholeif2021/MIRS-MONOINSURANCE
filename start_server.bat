@echo off
title MIRS - MonoInsurance Refill System
echo Starting local server for MIRS at http://localhost:8080 ...
start "" "http://localhost:8080"
python -m http.server 8080
pause
