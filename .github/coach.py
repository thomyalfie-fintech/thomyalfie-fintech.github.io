"""Coach de Plan Septiembre: recordatorios y retos por ntfy.

Corre cada hora desde GitHub Actions. Mira la hora en Israel y, si toca,
manda un recordatorio o revisa si Thomas registró el entrenamiento.
"""
import json
import random
import sys
import time
import urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

COACH_TOPIC = "thomas-coach-6b19db2791"
LOG_TOPIC = "thomas-log-2ff30305c3"
APP_URL = "https://thomyalfie-fintech.github.io/plan-septiembre/"
TZ = ZoneInfo("Asia/Jerusalem")

# weekday(): lunes=0 ... domingo=6
# (día, hora) -> acción
REMINDERS = {
    (0, 16): ("Hoy: Gym A", "Piernas + core a las 18:30. Preparate el bolso ahora, no a último momento."),
    (1, 16): ("Hoy: Gym B", "Pecho + espalda a las 18:30, y 10 minutos de bici al final. Sin excusas."),
    (2, 18): ("Hoy hay fútbol", "Entrenamiento 20:30. Comé algo liviano a las 18:30 y llevá agua."),
    (3, 8): ("Cardio suave (opcional)", "Si podés, 30 minutos de trote o bici a ritmo de charla. Suma para el aeróbico."),
    (4, 8): ("Hoy: Gym C", "Hombros + brazos. A la mañana o al mediodía, pero hoy."),
    (5, 10): ("Día de partido", "Hidratate, comé bien 3 horas antes y estirá el psoas. A romperla."),
    (6, 19): ("Arranca la semana", "Mañana Gym A. Dormí bien hoy, que septiembre se construye semana a semana."),
}

# (día, hora) -> (nombre, horas hacia atrás para buscar el registro)
CHECKS = {
    (0, 21): ("el Gym A", 10),
    (1, 21): ("el Gym B", 10),
    (2, 23): ("el fútbol", 10),
    (4, 16): ("el Gym C", 11),
    (6, 0): ("el partido", 12),  # domingo 00:xx revisa el sábado
}

INSULTOS = [
    "Che, pelotudo, no registraste {x}. ¿Septiembre te va a esperar sentado? Movete.",
    "¿Qué pasó con {x}, boludo? Otra vez haciéndote el distraído. Así no llegás a nada.",
    "No veo {x} registrado. O fuiste y sos un vago para anotarlo, o no fuiste y sos un vago. Elegí.",
    "Dale, flaco, {x} no se hizo solo. Después no llores en septiembre frente al espejo.",
    "Mirá vos, no hiciste {x}. Con esa disciplina vas a tener el físico de un fideo hervido.",
    "Tremendo crack: faltaste a {x}. Los músculos no crecen mirando Instagram, boludo.",
    "Si fuiste a {x}, anotalo. Si no fuiste, sos un pelotudo. Mañana no se falla.",
    "¿{x}? Nada. Cero. Ni un registro. Dejá de chamuyarte a vos mismo y arrancá.",
]


def send(title, message, tags):
    body = json.dumps({
        "topic": COACH_TOPIC,
        "title": title,
        "message": message,
        "tags": tags,
        "click": APP_URL,
        "priority": 4,
    }).encode()
    req = urllib.request.Request("https://ntfy.sh/", data=body, method="POST",
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        print("sent", r.status, title)


def logged_since(hours):
    since = int(time.time() - hours * 3600)
    url = f"https://ntfy.sh/{LOG_TOPIC}/json?poll=1&since={since}"
    with urllib.request.urlopen(url, timeout=20) as r:
        lines = r.read().decode().splitlines()
    msgs = [json.loads(l) for l in lines if l.strip()]
    return any(m.get("event") == "message" for m in msgs)


def main():
    now = datetime.now(TZ)
    key = (now.weekday(), now.hour)
    if "--test" in sys.argv:
        send("Plan Septiembre", "Prueba del coach automático. Funciona.", ["white_check_mark"])
        return
    if key in REMINDERS:
        title, msg = REMINDERS[key]
        send(title, msg, ["alarm_clock"])
    if key in CHECKS:
        name, hours = CHECKS[key]
        if logged_since(hours):
            print("ok, registrado:", name)
        else:
            send("¿Y " + name + "?", random.choice(INSULTOS).format(x=name), ["rage"])
    print("hora local", now.isoformat(), "nada más que hacer" if key not in REMINDERS and key not in CHECKS else "")


if __name__ == "__main__":
    main()
