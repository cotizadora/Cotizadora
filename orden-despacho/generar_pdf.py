# Genera Orden_de_Despacho_Portabilidad_con_Equipo.pdf (2 hojas, carta vertical)
import os
from PIL import Image
from reportlab.lib.pagesizes import letter
from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph,
                                Table, TableStyle, Spacer, NextPageTemplate, PageBreak)

HERE = os.path.dirname(os.path.abspath(__file__))
FD = "/usr/share/fonts/truetype/liberation/"
pdfmetrics.registerFont(TTFont("Arial", FD + "LiberationSans-Regular.ttf"))
pdfmetrics.registerFont(TTFont("Arial-Bold", FD + "LiberationSans-Bold.ttf"))
pdfmetrics.registerFontFamily("Arial", normal="Arial", bold="Arial-Bold")

MORADO = HexColor("#5B2D8E"); GRIS_FONDO = HexColor("#F7F5FA")
GRIS_TXT = HexColor("#666666"); GRIS_LINEA = HexColor("#CCCCCC")
W, H = letter
M = 40  # margen
LOGO = os.path.join(HERE, "logo-wom.png")

# Marca de agua: logo muy suave
WM = os.path.join(HERE, "_marca_agua.png")
im = Image.open(LOGO).convert("RGBA")
a = im.split()[3].point(lambda v: int(v * 0.06))
im.putalpha(a); im.save(WM)

B = "______"
L = "____________________"

# ---------- Hoja 1: portada ----------
def portada(c, doc):
    st = ParagraphStyle("p", fontName="Arial", fontSize=14, leading=19,
                        alignment=TA_CENTER, textColor=black)
    bloques = [
        "Orden de Despacho - Portabilidad con Equipo", "",
        "Asignatura: Técnico en Logística", "Profesor: Ricardo Paredes",
        "Alumno: Eduardo Pérez", "Fecha: 1 de diciembre de 2026", "",
        "Qué es este documento para la asignatura:",
        "La orden de despacho es el documento logístico que respalda la salida y la "
        "entrega de un producto desde el origen hasta el cliente. En Técnico en "
        "Logística se usa para registrar quién recibe, qué se entrega, a qué dirección, "
        "en qué condiciones y quién lo confirma, de modo que el despacho quede "
        "controlado y se pueda comprobar la entrega. Este trabajo, presentado al "
        "profesor Ricardo Paredes, muestra su aplicación en un caso real de despacho "
        "de un equipo móvil.",
    ]
    ancho = W - 2 * 60
    ps = []
    for t in bloques:
        p = Paragraph(t if t else "&nbsp;", st)
        _, h = p.wrap(ancho, H)
        ps.append((p, h))
    total = sum(h for _, h in ps)
    y = (H + total) / 2
    for p, h in ps:
        y -= h
        p.drawOn(c, 60, y)

# ---------- Hoja 2: orden ----------
def hoja_orden(c, doc):
    # marca de agua
    s = 340
    c.drawImage(WM, (W - s) / 2, (H - s) / 2 - 20, s, s, mask="auto")
    # logo
    c.drawImage(LOGO, M, H - M - 50, 50, 50, mask="auto")
    # título y datos
    c.setFillColor(MORADO); c.setFont("Arial-Bold", 15)
    c.drawRightString(W - M, H - M - 14, "Orden de Despacho - Portabilidad con Equipo")
    c.setFillColor(GRIS_TXT); c.setFont("Arial", 8.5)
    c.drawRightString(W - M, H - M - 28, "Fecha de emisión: 1 de diciembre de 2026")
    c.drawRightString(W - M, H - M - 39, "N° de orden: OD-14199061-6-0112")
    c.drawRightString(W - M, H - M - 50, "N° de ruta: RT-SCL-13105-9061")
    c.setStrokeColor(MORADO); c.setLineWidth(0.8)
    c.line(M, H - M - 58, W - M, H - M - 58)
    # pie
    yb = M + 10
    c.setStrokeColor(MORADO); c.setLineWidth(0.5); c.line(M, yb + 52, W - M, yb + 52)
    c.setFillColor(black); c.setFont("Arial-Bold", 8.5)
    c.drawString(M, yb + 36, "Ejecutiva de Portabilidad en Terreno - WOM")
    c.setFont("Arial", 8.5)
    c.drawString(M, yb + 24, "Teléfono: " + B)
    c.drawString(M, yb + 12, "Correo: " + B)
    xr = W - M - 200
    c.setStrokeColor(black); c.setLineWidth(0.6); c.line(xr, yb + 30, W - M, yb + 30)
    c.drawCentredString(xr + 100, yb + 19, "Firma / conformidad del cliente")
    c.drawCentredString(xr + 100, yb + 6, "Fecha: ____ / ____ / ________")

txt = ParagraphStyle("t", fontName="Arial", fontSize=8.5, leading=11)
txtb = ParagraphStyle("tb", parent=txt, fontName="Arial-Bold")
th = ParagraphStyle("th", parent=txt, fontName="Arial-Bold", textColor=white)
sec = ParagraphStyle("s", fontName="Arial-Bold", fontSize=10.5, leading=13,
                     textColor=MORADO, spaceBefore=9, spaceAfter=4)
chico = ParagraphStyle("c", parent=txt, fontSize=7.5, leading=9.5, textColor=GRIS_TXT)
bul = ParagraphStyle("b", parent=txt, leftIndent=10, bulletIndent=0, spaceAfter=2)

ANCHO = W - 2 * M

def tabla(enc, filas, anchos):
    data = [[Paragraph(e, th) for e in enc]] + \
           [[Paragraph(str(v), txt) for v in f] for f in filas]
    t = Table(data, colWidths=[ANCHO * x for x in anchos])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), MORADO),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, GRIS_LINEA),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 3.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t

def cuadro_cliente(filas):
    data = [[Paragraph(k, txtb), Paragraph(v, txt)] for k, v in filas]
    t = Table(data, colWidths=[ANCHO * 0.28, ANCHO * 0.72])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), GRIS_FONDO),
        ("BOX", (0, 0), (-1, -1), 0.4, GRIS_LINEA),
        ("INNERGRID", (0, 0), (-1, -1), 0.4, GRIS_LINEA),
        ("TOPPADDING", (0, 0), (-1, -1), 3.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t

story = [NextPageTemplate("orden"), PageBreak()]
story += [Paragraph("1. Datos del cliente", sec), cuadro_cliente([
    ("Nombre", "Edgardo Alfredo Lira Jiménez"),
    ("RUT", "14.199.061-6"),
    ("Dirección de despacho", "Pasaje Once #11275, El Bosque"),
    ("Teléfono de contacto", L),
    ("Correo", "pizarromaribel689@gmail.com"),
])]
story += [Paragraph("2. Líneas a portar", sec), tabla(
    ["N°", "Número", "Compañía de origen", "Compañía destino", "Observación"],
    [["1", B, B, "WOM", B], ["2", B, B, "WOM", B]],
    [0.07, 0.22, 0.25, 0.18, 0.28])]
story += [Paragraph("3. Detalle del equipo", sec), tabla(
    ["Modelo", "Pie", "N° cuotas", "Valor cuota", "Total equipo", "Forma de pago del pie"],
    [["Apple iPhone 13, 128 GB, negro (Medianoche)", "$0", "12", "$48.333", "$579.990", L]],
    [0.30, 0.07, 0.10, 0.12, 0.13, 0.28]),
    Spacer(1, 4),
    Paragraph("Total equipo: 12 cuotas de $48.333 = $579.990. El equipo se despacha a la "
              "dirección indicada en el punto 1.", txt),
    Spacer(1, 2),
    Paragraph("Marca: Apple. Modelo: iPhone 13. Estado: nuevo. Peso del equipo: 173 g. "
              "Medidas del equipo: 146,7 x 71,5 x 7,65 mm. Contenido del paquete: iPhone 13, "
              "cargador de pared y cable USB-C a Lightning.", chico)]
story += [Paragraph("4. Plan contratado", sec), tabla(
    ["Nombre del plan", "Valor mensual por línea", "N° de líneas", "Total mensual"],
    [["Plan W", "$11.990", B, "$ " + B]], [0.25, 0.30, 0.20, 0.25])]
story += [Paragraph("5. Despacho", sec), tabla(
    ["Dirección", "Comuna", "Plazo estimado", "Persona que recibe"],
    [["Pasaje Once #11275", "El Bosque", L, "Edgardo Alfredo Lira Jiménez"]],
    [0.27, 0.18, 0.25, 0.30])]
story += [Paragraph("6. Condiciones y notas importantes de portabilidad", sec)]
for n in [
    "La portabilidad demora entre 24 y 48 horas hábiles desde la aceptación de la solicitud.",
    "El titular debe mantener su deuda al día con la compañía de origen. Si existe una boleta "
    "recién emitida, debe pagarse antes de iniciar el trámite y conservar el comprobante, ya que "
    "el pago puede tardar en reflejarse.",
    "Se debe informar si alguna línea mantiene equipo pendiente de pago o contrato vigente con "
    "la compañía anterior.",
    "El chip nuevo se activa cuando la línea anterior deja de tener señal.",
]:
    story.append(Paragraph(n, bul, bulletText="•"))

out = os.path.join(HERE, "Orden_de_Despacho_Portabilidad_con_Equipo.pdf")
doc = BaseDocTemplate(out, pagesize=letter, title="Orden de Despacho - Portabilidad con Equipo",
                      author="Eduardo Pérez")
doc.addPageTemplates([
    PageTemplate("portada", [Frame(M, M, W - 2 * M, H - 2 * M, id="f0")], onPage=portada),
    PageTemplate("orden", [Frame(M, M + 70, W - 2 * M, H - 2 * M - 70 - 64, id="f1",
                                 leftPadding=0, rightPadding=0)], onPage=hoja_orden),
])
doc.build(story)
os.remove(WM)
print(out)
