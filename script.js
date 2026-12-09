/*
  script.js - ПОВЕДЕНИЕ сайта (что происходит при нажатиях).
  JavaScript умеет находить элементы страницы и реагировать на действия игрока.

  ВАЖНО ПРО АВТОРИЗАЦИЮ:
  Настоящий вход требует СЕРВЕРА: он хранит пользователей и проверяет пароли.
  У простого сайта из HTML и CSS сервера нет, поэтому здесь аккаунты хранятся
  в localStorage - это маленькое хранилище В БРАУЗЕРЕ самого игрока.
  Значит: аккаунт виден только в этом браузере на этом устройстве.
  Это отлично подходит для учёбы и макета, но НЕ защита. Для настоящих аккаунтов
  позже подключают сервис вроде Firebase или Supabase (они дают готовый сервер).
*/

// ---------- 1. Находим нужные элементы страницы по id ----------
// document.getElementById("имя") возвращает элемент, у которого в HTML стоит id="имя"
const modal       = document.getElementById("auth-modal");
const btnOpen     = document.getElementById("btn-open-auth");
const btnClose    = document.getElementById("btn-close-auth");
const btnLogout   = document.getElementById("btn-logout");
const userBox     = document.getElementById("user-box");
const userNameEl  = document.getElementById("user-name");
const welcome     = document.getElementById("welcome");
const formLogin   = document.getElementById("form-login");
const formReg     = document.getElementById("form-register");
const loginError  = document.getElementById("login-error");
const regError    = document.getElementById("reg-error");

// Имена ключей в localStorage (как названия ящиков, куда мы кладём данные)
const USERS_KEY   = "game_users";     // все зарегистрированные аккаунты
const CURRENT_KEY = "game_current";   // кто сейчас вошёл


// ---------- 2. Работа с хранилищем ----------

// Достаём список аккаунтов. В localStorage всё хранится текстом,
// поэтому JSON.parse превращает текст обратно в объект.
// Запись вида { "Маша": "хеш пароля", "Петя": "хеш пароля" }
function loadUsers() {
  const text = localStorage.getItem(USERS_KEY);
  return text ? JSON.parse(text) : {};    // если ничего нет - пустой список
}

// Сохраняем список: JSON.stringify превращает объект в текст
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

// Пароль нельзя хранить открытым текстом, поэтому превращаем его в "хеш" -
// длинную строку, из которой пароль не восстановить. Одинаковые пароли дают одинаковые хеши,
// так мы потом сравниваем. "async/await" нужны, потому что хеширование выполняется не мгновенно.
async function hashPassword(password) {
  // На некоторых браузерах/адресах хеширование недоступно - тогда храним как есть (только для учёбы!)
  if (!window.crypto || !crypto.subtle) return password;
  const bytes  = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  // превращаем байты в строку из букв и цифр
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}


// ---------- 3. Показ окна и вкладок ----------

function openModal()  { modal.hidden = false; }
function closeModal() {
  modal.hidden = true;
  loginError.textContent = "";            // чистим старые ошибки
  regError.textContent = "";
}

btnOpen.addEventListener("click", openModal);     // нажали "Войти" - показать окно
btnClose.addEventListener("click", closeModal);   // нажали крестик - закрыть

// Клик по тёмному фону вокруг окна тоже закрывает его
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();       // target - куда именно кликнули
});

// Переключение вкладок "Вход" / "Регистрация"
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    // убираем подсветку у всех вкладок и ставим на нажатую
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");

    // data-tab в HTML хранит имя вкладки: "login" или "register"
    const isLogin = tab.dataset.tab === "login";
    formLogin.hidden = !isLogin;          // показываем нужную форму, прячем другую
    formReg.hidden   = isLogin;
  });
});


// ---------- 4. Регистрация ----------
formReg.addEventListener("submit", async (event) => {
  event.preventDefault();                 // не даём браузеру перезагрузить страницу при отправке формы

  const name  = document.getElementById("reg-name").value.trim();   // trim убирает пробелы по краям
  const pass  = document.getElementById("reg-pass").value;
  const pass2 = document.getElementById("reg-pass2").value;
  const users = loadUsers();

  // Проверки по порядку: если что-то не так - пишем ошибку и выходим (return)
  if (name.length < 3)        { regError.textContent = "Имя: минимум 3 буквы"; return; }
  if (users[name])            { regError.textContent = "Такое имя уже занято"; return; }
  if (pass.length < 6)        { regError.textContent = "Пароль: минимум 6 символов"; return; }
  if (pass !== pass2)         { regError.textContent = "Пароли не совпадают"; return; }

  // Всё хорошо: сохраняем аккаунт и сразу входим
  users[name] = await hashPassword(pass);
  saveUsers(users);
  loginAs(name);
  formReg.reset();                        // очищаем поля формы
});


// ---------- 5. Вход ----------
formLogin.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name  = document.getElementById("login-name").value.trim();
  const pass  = document.getElementById("login-pass").value;
  const users = loadUsers();

  // Сравниваем хеш введённого пароля с сохранённым
  if (!users[name] || users[name] !== await hashPassword(pass)) {
    loginError.textContent = "Неверное имя или пароль";   // специально не говорим, что именно неверно
    return;
  }
  loginAs(name);
  formLogin.reset();
});


// ---------- 6. Вошли / вышли ----------

// Запоминаем, кто вошёл, и обновляем страницу
function loginAs(name) {
  localStorage.setItem(CURRENT_KEY, name);
  closeModal();
  updateView();
}

btnLogout.addEventListener("click", () => {
  localStorage.removeItem(CURRENT_KEY);   // забываем, кто вошёл
  updateView();
});

// Показывает на странице то, что нужно: "Войти" или имя игрока.
// Вызывается при каждом входе/выходе и при загрузке страницы.
function updateView() {
  const name = localStorage.getItem(CURRENT_KEY);

  if (name) {
    btnOpen.hidden  = true;               // прячем "Войти"
    userBox.hidden  = false;              // показываем имя и "Выйти"
    userNameEl.textContent = name;        // textContent безопасно вставляет текст
    welcome.hidden  = false;
    welcome.textContent = "Привет, " + name + "!";
  } else {
    btnOpen.hidden  = false;
    userBox.hidden  = true;
    welcome.hidden  = true;
  }
}

// ---------- 7. Запуск ----------
// При открытии страницы сразу проверяем, не входил ли игрок раньше
updateView();

// ---------- 8. Окно "Приложение скоро будет доступно" ----------
const soonModal = document.getElementById("soon-modal");

// нажали "Для Android" - показываем окно
document.getElementById("btn-android").addEventListener("click", () => {
  soonModal.hidden = false;
});

// крестик закрывает окно
document.getElementById("btn-close-soon").addEventListener("click", () => {
  soonModal.hidden = true;
});

// клик по тёмному фону вокруг окна тоже закрывает его
soonModal.addEventListener("click", (event) => {
  if (event.target === soonModal) soonModal.hidden = true;
});