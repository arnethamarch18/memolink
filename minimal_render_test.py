import flet as ft

def main(page: ft.Page):
    page.bgcolor = ft.Colors.RED
    page.add(ft.Text("RED SCREEN TEST", size=40, color=ft.Colors.WHITE))

ft.run(main)
