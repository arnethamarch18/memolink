import flet as ft
from database.db import init_db

def main(page: ft.Page):
    init_db()
    page.bgcolor = "#F7F7F2"
    page.add(ft.Text("STEP1 OK", size=30))

ft.run(main)
