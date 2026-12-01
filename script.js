function mostrarRetiroMonto(valor) {
    var campo = document.querySelector('.retiro-monto-personalizado');
    if (valor === 'otros') {
        campo.style.display = 'flex';
    } else {
        campo.style.display = 'none';
        // Aqui se puede mostrar un mensaje o simular la accion de retiro
    }
}

function mostrarDepositoMonto(valor) {
    var campo = document.querySelector('.deposito-monto-personalizado');
    if (valor === 'otros') {
        campo.style.display = 'flex';
    } else {
        campo.style.display = 'none';
        // Aqui se puede mostrar un mensaje o simular la accion de deposito
    }
}

/* =====================================================================
   SIMULADOR DE CAJERO BANCARIO - LOGICA EN JAVASCRIPT PURO
   Solo se usan vectores (arreglos dentro de arreglos). Sin objetos/JSON.
   El HTML y el diseño base NO se modifican: solo se agrega este script.
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. ESTRUCTURA DE LOS VECTORES
   ---------------------------------------------------------------------
   clientes: vector de vectores. Cada cliente es:
       [ dni, nombre, saldo, password ]
        [0]   [1]     [2]    [3]
   movimientos: vector de vectores. Cada movimiento es:
       [ dni, tipo, descripcion, monto, fecha ]
        [0]   [1]   [2]          [3]    [4]
   Los movimientos se relacionan con el cliente mediante el DNI.
   Las constantes C_* y M_* evitan "numeros magicos" al usar los indices.
   --------------------------------------------------------------------- */
const C_DNI = 0, C_NOMBRE = 1, C_SALDO = 2, C_PASS = 3;
const M_DNI = 0, M_TIPO = 1, M_DESC = 2, M_MONTO = 3, M_FECHA = 4;

// Datos de ejemplo (para poder probar el login sin registrar antes)
const clientes = [
    ['0987654321', 'Juan Perez', 1500, '1234'],
    ['0912345678', 'Maria Gonzalez', 2500, '4321'],
    ['0923456789', 'Carlos Lopez', 800, '5678']
];

const movimientos = [
    ['0987654321', 'retiro', 'Retiro de efectivo', 50, '2025-11-06 10:30:00'],
    ['0987654321', 'deposito', 'Deposito de efectivo', 100, '2025-11-06 11:45:00'],
    ['0912345678', 'pago', 'Pago de Luz', 25, '2025-11-06 12:15:00']
];

// Sesion activa: guarda la POSICION del cliente dentro del vector `clientes`.
// -1 significa que nadie ha iniciado sesion.
let sesionIndice = -1;

/* ---------------------------------------------------------------------
   2. FUNCIONES AUXILIARES
   --------------------------------------------------------------------- */

// Devuelve true si el texto no esta vacio y TODOS sus caracteres son digitos 0-9.
function esNumerico(texto) {
    if (texto.length === 0) return false;
    for (let i = 0; i < texto.length; i++) {
        if (texto[i] < '0' || texto[i] > '9') return false;
    }
    return true;
}

// BUSQUEDA: recorre el vector de clientes con un ciclo for y compara el DNI
// (posicion [0]). Devuelve la posicion encontrada o -1 si no existe.
function buscarCliente(dni) {
    for (let i = 0; i < clientes.length; i++) {
        if (clientes[i][C_DNI] === dni) return i;
    }
    return -1;
}

// Evita errores de coma flotante (ej. 0.1 + 0.2) dejando 2 decimales.
function redondear(n) {
    return Math.round(n * 100) / 100;
}

function formatoDinero(n) {
    return '$' + n.toFixed(2);
}

// Fecha y hora actual con el formato 'AAAA-MM-DD HH:MM:SS'
function fechaActual() {
    const d = new Date();
    const dos = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()) + ' ' +
           dos(d.getHours()) + ':' + dos(d.getMinutes()) + ':' + dos(d.getSeconds());
}

/* VALIDACION DE MONTOS
   Parametros: texto ingresado, permiteCero (capital inicial), exigeMultiplo10.
   Devuelve un vector [valor, mensajeDeError]; si no hay error, el mensaje es ''. */
function validarMonto(texto, permiteCero, exigeMultiplo10) {
    texto = texto.trim();
    if (texto === '') return [0, 'Ingrese un monto.'];
    const valor = Number(texto);
    if (isNaN(valor) || !isFinite(valor)) return [0, 'El monto debe ser numerico.'];
    if (valor < 0) return [0, 'El monto no puede ser negativo.'];
    if (valor === 0 && !permiteCero) return [0, 'El monto debe ser mayor a cero.'];
    // Maximo 2 decimales (se compara con tolerancia por la coma flotante)
    if (Math.abs(Math.round(valor * 100) - valor * 100) > 1e-6) {
        return [0, 'El monto admite como maximo 2 decimales.'];
    }
    if (exigeMultiplo10 && valor % 10 !== 0) return [0, 'El monto debe ser multiplo de $10.'];
    return [valor, ''];
}

// Agrega un movimiento al final del vector `movimientos` (push).
function registrarMovimiento(dni, tipo, descripcion, monto) {
    movimientos.push([dni, tipo, descripcion, monto, fechaActual()]);
}

/* ---------------------------------------------------------------------
   3. MENSAJES (toast flotante: no altera el diseño de las pantallas)
   --------------------------------------------------------------------- */
let toastEl = null;
let toastTimer = null;

function mostrarMensaje(texto, tipo) {
    if (toastEl === null) {
        toastEl = document.createElement('div');
        toastEl.style.cssText =
            'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9999;' +
            'max-width:90vw;padding:12px 22px;border-radius:10px;color:#fff;font-weight:600;' +
            'font-size:1rem;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.25);cursor:pointer;';
        toastEl.addEventListener('click', ocultarMensaje);
        document.body.appendChild(toastEl);
    }
    toastEl.textContent = texto;
    toastEl.style.background = (tipo === 'ok') ? '#1e8e5a' : (tipo === 'info' ? '#2176c7' : '#c0392b');
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(ocultarMensaje, 6000);
}

function ocultarMensaje() {
    if (toastEl !== null) toastEl.style.display = 'none';
}

/* ---------------------------------------------------------------------
   4. ACTUALIZACION DE PANTALLAS (saldo y movimientos en "tiempo real")
   --------------------------------------------------------------------- */

// Cambia de pantalla marcando el radio correspondiente (asi funciona el HTML base)
function irAPantalla(id) {
    document.getElementById(id).checked = true;
    actualizarPantallas();
}

// Refresca saldo en TODAS las pantallas, el saludo y la lista de movimientos.
function actualizarPantallas() {
    const saldos = document.querySelectorAll('.atm-balance span');
    const texto = (sesionIndice === -1) ? '$0.00' : formatoDinero(clientes[sesionIndice][C_SALDO]);
    for (let i = 0; i < saldos.length; i++) saldos[i].textContent = texto;

    const saludo = document.querySelector('#pantalla-bienvenida h2');
    saludo.textContent = (sesionIndice === -1) ? 'Bienvenido' : 'Bienvenido, ' + clientes[sesionIndice][C_NOMBRE];

    mostrarUltimosMovimientos();
}

/* Muestra los ULTIMOS 5 movimientos del cliente en sesion.
   Se recorre `movimientos` de atras hacia adelante (los mas recientes estan
   al final) y se filtran los que tengan el mismo DNI, hasta juntar 5. */
function mostrarUltimosMovimientos() {
    const lista = document.getElementById('lista-movimientos');
    lista.textContent = '';
    if (sesionIndice === -1) return;

    const dni = clientes[sesionIndice][C_DNI];
    let encontrados = 0;
    for (let i = movimientos.length - 1; i >= 0 && encontrados < 5; i--) {
        const m = movimientos[i];
        if (m[M_DNI] !== dni) continue;
        encontrados++;

        const esIngreso = (m[M_TIPO] === 'deposito');
        const fila = document.createElement('div');
        fila.style.cssText = 'display:flex;justify-content:space-between;gap:16px;padding:7px 12px;' +
            'border-bottom:1px solid #d6e9f8;font-size:.95rem;color:#1a2980;';

        const izq = document.createElement('div');
        const desc = document.createElement('strong');
        desc.textContent = m[M_DESC];                       // textContent: evita inyectar HTML
        const detalle = document.createElement('div');
        detalle.style.cssText = 'font-size:.8rem;color:#2980b9;';
        detalle.textContent = m[M_TIPO].toUpperCase() + ' · ' + m[M_FECHA];
        izq.appendChild(desc);
        izq.appendChild(detalle);

        const der = document.createElement('div');
        der.style.cssText = 'font-weight:700;white-space:nowrap;color:' + (esIngreso ? '#1e8e5a' : '#c0392b') + ';';
        der.textContent = (esIngreso ? '+' : '-') + formatoDinero(m[M_MONTO]);

        fila.appendChild(izq);
        fila.appendChild(der);
        lista.appendChild(fila);
    }
    if (encontrados === 0) {
        const vacio = document.createElement('div');
        vacio.style.cssText = 'padding:8px;text-align:center;color:#2980b9;';
        vacio.textContent = 'Sin movimientos registrados.';
        lista.appendChild(vacio);
    }
}

/* ---------------------------------------------------------------------
   5. REGISTRO DE CLIENTES
   --------------------------------------------------------------------- */
function registrarCliente() {
    const dni = document.getElementById('reg-dni').value.trim();
    const nombre = document.getElementById('reg-nombre').value.trim();
    const capitalTxt = document.getElementById('reg-capital').value;
    const pass = document.getElementById('reg-pass').value;

    // Validaciones (se detiene en el primer error)
    if (!esNumerico(dni) || dni.length < 6 || dni.length > 10) {
        mostrarMensaje('El DNI debe tener entre 6 y 10 digitos numericos.', 'error'); return;
    }
    if (buscarCliente(dni) !== -1) {                       // DNI duplicado
        mostrarMensaje('Ya existe un cliente registrado con ese DNI.', 'error'); return;
    }
    if (nombre.length < 3) {
        mostrarMensaje('Ingrese el nombre completo del cliente.', 'error'); return;
    }
    const capital = validarMonto(capitalTxt, true, false); // el capital inicial puede ser 0
    if (capital[1] !== '') { mostrarMensaje('Capital inicial: ' + capital[1], 'error'); return; }
    if (pass.length !== 4 || !esNumerico(pass)) {
        mostrarMensaje('La contraseña debe tener exactamente 4 digitos numericos.', 'error'); return;
    }

    // Todo correcto: se agrega un sub-arreglo nuevo al vector de clientes
    clientes.push([dni, nombre, capital[0], pass]);

    document.getElementById('reg-dni').value = '';
    document.getElementById('reg-nombre').value = '';
    document.getElementById('reg-capital').value = '';
    document.getElementById('reg-pass').value = '';
    document.getElementById('dni-login').value = dni;      // facilita el login siguiente
    irAPantalla('login');
    mostrarMensaje('Cliente registrado correctamente. Ya puede iniciar sesion.', 'ok');
}

/* ---------------------------------------------------------------------
   6. LOGIN Y CIERRE DE SESION
   --------------------------------------------------------------------- */
function iniciarSesion() {
    const dni = document.getElementById('dni-login').value.trim();
    const pass = document.getElementById('pass-login').value;

    if (!esNumerico(dni) || dni.length < 6 || dni.length > 10) {
        mostrarMensaje('Ingrese un DNI valido (6 a 10 digitos numericos).', 'error'); return;
    }
    if (pass.length !== 4 || !esNumerico(pass)) {
        mostrarMensaje('La contraseña debe tener exactamente 4 digitos numericos.', 'error'); return;
    }
    const pos = buscarCliente(dni);
    if (pos === -1) {                                      // el DNI no esta en el vector
        mostrarMensaje('El DNI no esta registrado.', 'error'); return;
    }
    if (clientes[pos][C_PASS] !== pass) {                  // compara con la clave almacenada
        mostrarMensaje('Contraseña incorrecta.', 'error'); return;
    }

    sesionIndice = pos;                                    // la sesion queda activa hasta "Cerrar sesion"
    document.getElementById('dni-login').value = '';
    document.getElementById('pass-login').value = '';
    ocultarMensaje();
    irAPantalla('bienvenida');
}

function cerrarSesion() {
    sesionIndice = -1;
    document.getElementById('monto-retiro').value = '';
    document.getElementById('monto-deposito').value = '';
    document.getElementById('servicio-pago').value = '';
    document.getElementById('monto-pago').value = '';
    ocultarRetiroMonto();
    ocultarDepositoMonto();
    irAPantalla('login');
    mostrarMensaje('Sesion cerrada correctamente.', 'info');
}

/* ---------------------------------------------------------------------
   7. OPERACIONES BANCARIAS
   --------------------------------------------------------------------- */
function procesarRetiro(texto) {
    if (sesionIndice === -1) return;
    const r = validarMonto(texto, false, true);            // > 0 y multiplo de 10
    if (r[1] !== '') { mostrarMensaje(r[1], 'error'); return; }
    const monto = r[0];
    const saldo = clientes[sesionIndice][C_SALDO];
    if (monto > saldo) {                                   // saldo suficiente
        mostrarMensaje('Saldo insuficiente. Su saldo es ' + formatoDinero(saldo) + '.', 'error'); return;
    }
    clientes[sesionIndice][C_SALDO] = redondear(saldo - monto);   // actualiza el vector
    registrarMovimiento(clientes[sesionIndice][C_DNI], 'retiro', 'Retiro de efectivo', monto);
    document.getElementById('monto-retiro').value = '';
    ocultarRetiroMonto();
    actualizarPantallas();
    mostrarMensaje('Retiro exitoso de ' + formatoDinero(monto) + '. Nuevo saldo: ' +
                   formatoDinero(clientes[sesionIndice][C_SALDO]), 'ok');
}

function procesarDeposito(texto) {
    if (sesionIndice === -1) return;
    const r = validarMonto(texto, false, true);            // > 0 y multiplo de 10
    if (r[1] !== '') { mostrarMensaje(r[1], 'error'); return; }
    const monto = r[0];
    clientes[sesionIndice][C_SALDO] = redondear(clientes[sesionIndice][C_SALDO] + monto);
    registrarMovimiento(clientes[sesionIndice][C_DNI], 'deposito', 'Deposito de efectivo', monto);
    document.getElementById('monto-deposito').value = '';
    ocultarDepositoMonto();
    actualizarPantallas();
    mostrarMensaje('Deposito exitoso de ' + formatoDinero(monto) + '. Nuevo saldo: ' +
                   formatoDinero(clientes[sesionIndice][C_SALDO]), 'ok');
}

function procesarPago() {
    if (sesionIndice === -1) return;
    const servicio = document.getElementById('servicio-pago').value.trim();
    if (servicio === '') { mostrarMensaje('Ingrese el nombre del servicio.', 'error'); return; }
    const r = validarMonto(document.getElementById('monto-pago').value, false, false);
    if (r[1] !== '') { mostrarMensaje(r[1], 'error'); return; }
    const monto = r[0];
    const saldo = clientes[sesionIndice][C_SALDO];
    if (monto > saldo) {
        mostrarMensaje('Saldo insuficiente. Su saldo es ' + formatoDinero(saldo) + '.', 'error'); return;
    }
    clientes[sesionIndice][C_SALDO] = redondear(saldo - monto);
    registrarMovimiento(clientes[sesionIndice][C_DNI], 'pago', 'Pago de ' + servicio, monto);
    document.getElementById('servicio-pago').value = '';
    document.getElementById('monto-pago').value = '';
    actualizarPantallas();
    mostrarMensaje('Pago de ' + servicio + ' por ' + formatoDinero(monto) + ' realizado. Nuevo saldo: ' +
                   formatoDinero(clientes[sesionIndice][C_SALDO]), 'ok');
}

/* Funciones que el HTML base llama desde los botones "Cancelar"
   (onclick="ocultarRetiroMonto()") pero que no estaban definidas. */
function ocultarRetiroMonto() {
    document.querySelector('.retiro-monto-personalizado').style.display = 'none';
    document.getElementById('monto-retiro').value = '';
}
function ocultarDepositoMonto() {
    document.querySelector('.deposito-monto-personalizado').style.display = 'none';
    document.getElementById('monto-deposito').value = '';
}

/* ---------------------------------------------------------------------
   8. EVENTOS
   --------------------------------------------------------------------- */

// Evita que el navegador valide/recargue los formularios: la validacion
// la hace este script y muestra mensajes propios.
const formularios = document.querySelectorAll('form');
for (let i = 0; i < formularios.length; i++) formularios[i].noValidate = true;

// Contenedor de movimientos en la pantalla de consulta (creado por DOM)
const resumenConsulta = document.querySelector('#pantalla-consulta .atm-summary');
const listaMov = document.createElement('div');
listaMov.id = 'lista-movimientos';
listaMov.style.cssText = 'width:100%;max-width:480px;margin-bottom:10px;';
resumenConsulta.insertAdjacentElement('afterend', listaMov);

// Boton "Cerrar sesion" en la pantalla "Mas opciones" (reusa el estilo .atm-back)
const btnSalir = document.createElement('button');
btnSalir.type = 'button';
btnSalir.id = 'btn-cerrar-sesion';
btnSalir.className = 'atm-back';
btnSalir.textContent = 'Cerrar sesion';
document.querySelector('#pantalla-mas .atm-summary').insertAdjacentElement('afterend', btnSalir);

/* DELEGACION DE EVENTOS: un solo listener en `document` atiende todos los
   botones (montos predefinidos, "Retirar"/"Depositar", "Acceder", "Cerrar
   sesion"). Con e.target.closest(...) se identifica que boton se presiono. */
document.addEventListener('click', function (e) {
    // a) Montos predefinidos ($10, $20, ... $100) y "Otros"
    const billete = e.target.closest('.atm-billete-btn');
    if (billete) {
        const texto = billete.textContent.trim();
        if (texto === 'Otros') return;                     // solo muestra el campo (lo hace el HTML base)
        const monto = texto.replace('$', '');              // '$50' -> '50'
        const pantalla = billete.closest('.atm-screen').id;
        if (pantalla === 'pantalla-retiro') procesarRetiro(monto);
        else if (pantalla === 'pantalla-deposito') procesarDeposito(monto);
        return;
    }
    // b) Botones "Retirar" / "Depositar" del monto personalizado
    const personalizado = e.target.closest('.atm-btn-retirar');
    if (personalizado) {
        const pantalla = personalizado.closest('.atm-screen').id;
        if (pantalla === 'pantalla-retiro') procesarRetiro(document.getElementById('monto-retiro').value);
        else if (pantalla === 'pantalla-deposito') procesarDeposito(document.getElementById('monto-deposito').value);
        return;
    }
    // c) Boton "Acceder": es un <label for="bienvenida">, que por si solo cambiaria
    //    de pantalla sin validar. Se cancela y se navega solo si el login es correcto.
    const acceder = e.target.closest('#pantalla-login label[for="bienvenida"]');
    if (acceder) { e.preventDefault(); iniciarSesion(); return; }
    // d) Cerrar sesion
    if (e.target.closest('#btn-cerrar-sesion')) cerrarSesion();
});

// Formularios: Registro, Pago y Enter en montos personalizados
document.addEventListener('submit', function (e) {
    e.preventDefault();
    const pantalla = e.target.closest('.atm-screen').id;
    if (pantalla === 'pantalla-registro') registrarCliente();
    else if (pantalla === 'pantalla-pago') procesarPago();
    else if (pantalla === 'pantalla-retiro') procesarRetiro(document.getElementById('monto-retiro').value);
    else if (pantalla === 'pantalla-deposito') procesarDeposito(document.getElementById('monto-deposito').value);
});

// Teclado: Enter en los campos de login o sobre el boton "Acceder"
document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target.closest('#pantalla-login')) { e.preventDefault(); iniciarSesion(); }
});

// Proteccion: sin sesion no se puede entrar a pantallas de operaciones
const radios = document.querySelectorAll('input[name="pantalla"]');
for (let i = 0; i < radios.length; i++) {
    radios[i].addEventListener('change', function () {
        ocultarMensaje();
        if (sesionIndice === -1 && this.id !== 'login' && this.id !== 'registro') {
            document.getElementById('login').checked = true;
        }
        actualizarPantallas();
    });
}

actualizarPantallas();   // estado inicial