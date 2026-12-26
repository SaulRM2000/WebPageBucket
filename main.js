/* ---------- Datos del local: edita aquí ---------- */
const ZONA_HORARIA = "Europe/Madrid";

// Índice = día de la semana (0 domingo). Horas en decimal: 7.5 son las 7:30.
// Si cambias algo, actualiza también la tabla de horario en index.html.
const HORARIO = [[9, 14], [7.5, 20], [7.5, 20], [7.5, 20], [7.5, 20], [7.5, 20], [8.5, 20]];
const CIERRES = ["12-25", "01-01"]; // mes-día

// Cantidades en ml. Los precios están en la carta, en index.html.
const CAFES = {
  solo:     { cafe: 30, leche: 0,   espuma: 0,  nota: "Corto y sin nada más." },
  cortado:  { cafe: 30, leche: 30,  espuma: 10, nota: "Mitad café, mitad leche y un dedo de espuma." },
  conleche: { cafe: 40, leche: 120, espuma: 20, nota: "El del desayuno. Pide la leche templada si tienes prisa." },
  manchado: { cafe: 15, leche: 150, espuma: 20, nota: "Un vaso de leche con el café justo para darle color." },
  hielo:    { cafe: 40, leche: 0,   espuma: 0,  hielo: true, nota: "Te damos el café y el vaso aparte. Lo viertes tú." },
};

/* ---------- El vaso ---------- */
const FONDO = 436;     // y del fondo interior en el SVG
const UNIDADES_ML = 2.2; // alto por mililitro
const NOMBRES = { cafe: "Café", leche: "Leche", espuma: "Espuma" };

function servir(id) {
  const receta = CAFES[id];
  let y = FONDO;

  for (const capa of ["cafe", "leche", "espuma"]) {
    const alto = receta[capa] * UNIDADES_ML;
    y -= alto;

    const rect = document.querySelector(`[data-layer="${capa}"]`);
    rect.style.y = `${y}px`;
    rect.style.height = `${alto}px`;

    // <text> no admite "y" en CSS, así que se desplaza con transform
    const medida = document.querySelector(`[data-measure="${capa}"]`);
    medida.setAttribute("y", 0);
    medida.style.transform = `translateY(${y + alto / 2 + 7}px)`;
    medida.classList.toggle("is-off", alto === 0);
    if (alto) medida.textContent = capa === "espuma" ? NOMBRES[capa] : `${NOMBRES[capa]} ${receta[capa]} ml`;
  }

  document.querySelector("[data-ice]").classList.toggle("is-on", Boolean(receta.hielo));
}

function describir(id) {
  const receta = CAFES[id];
  const precio = document.querySelector(`[data-precio="${id}"]`).textContent;
  const partes = [`Café ${receta.cafe} ml`];
  if (receta.leche) partes.push(`leche ${receta.leche} ml`);
  if (receta.espuma) partes.push("espuma");
  if (receta.hielo) partes.push("hielo");

  escribir("[data-note]", `${receta.nota} ${precio}`);
  escribir("[data-recipe]", `${new Intl.ListFormat("es").format(partes)}.`);
}

// Solo toca el texto si cambia, para no repetir avisos en lectores de pantalla
function escribir(selector, texto) {
  const el = document.querySelector(selector);
  if (el.textContent !== texto) el.textContent = texto;
}

function iniciarVaso() {
  const elegido = () => document.querySelector('input[name="cafe"]:checked').value;

  document.querySelectorAll('input[name="cafe"]').forEach((input) => {
    input.addEventListener("change", () => {
      servir(input.value);
      describir(input.value);
    });
  });

  // El navegador puede restaurar otra opción al recargar
  describir(elegido());

  // Al cargar, el vaso empieza vacío y se llena una vez
  document.querySelectorAll("[data-layer]").forEach((rect) => {
    rect.style.y = `${FONDO}px`;
    rect.style.height = "0px";
  });
  document.querySelector(".glass").getBoundingClientRect();
  setTimeout(() => servir(elegido()), 250);
}

/* ---------- Horario ---------- */
function ahoraEnElLocal(fecha = new Date()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: ZONA_HORARIA, hourCycle: "h23", weekday: "short",
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(fecha).map((p) => [p.type, p.value])
  );
  return {
    dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(partes.weekday),
    hora: Number(partes.hour) + Number(partes.minute) / 60,
    fecha: `${partes.month}-${partes.day}`,
  };
}

const formatoHora = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function proximaApertura() {
  for (let i = 1; i <= 14; i++) {
    const { dia, fecha } = ahoraEnElLocal(new Date(Date.now() + i * 86_400_000));
    if (CIERRES.includes(fecha)) continue;
    return `abrimos ${i === 1 ? "mañana" : `el ${DIAS[dia]}`} a las ${formatoHora(HORARIO[dia][0])}`;
  }
  return "consulta el horario";
}

function pintarHorario() {
  const { dia, hora, fecha } = ahoraEnElLocal();
  const [abre, cierra] = HORARIO[dia];
  const festivo = CIERRES.includes(fecha);
  const abierto = !festivo && hora >= abre && hora < cierra;

  let texto;
  if (festivo) texto = `Hoy cerramos, ${proximaApertura()}`;
  else if (abierto) texto = `Abierto hasta las ${formatoHora(cierra)}`;
  else if (hora < abre) texto = `Cerrado, abrimos a las ${formatoHora(abre)}`;
  else texto = `Cerrado, ${proximaApertura()}`;
  escribir("[data-status]", texto);

  document.querySelectorAll("[data-days]").forEach((fila) => {
    fila.classList.toggle("is-today", fila.dataset.days.split(" ").includes(String(dia)));
  });

  document.querySelectorAll(".shift").forEach((turno) => {
    turno.querySelector(".now")?.remove();
    if (abierto && hora >= Number(turno.dataset.from) && hora < Number(turno.dataset.to)) {
      const aviso = document.createElement("p");
      aviso.className = "now";
      aviso.textContent = "Sirviendo ahora";
      turno.querySelector("header").append(aviso);
    }
  });
}

iniciarVaso();
pintarHorario();
setInterval(pintarHorario, 60_000);
