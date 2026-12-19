@echo off
cd /d "%~dp0"
title QuantumGuard AI - Demo Launcher
node scripts\launch-local.mjs
if errorlevel 1 (
  echo.
  echo A startup error occurred. Read the message above and docs\FIRST_STEPS_WINDOWS.md
  pause
)
