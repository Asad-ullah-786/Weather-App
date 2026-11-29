const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const locationButton = document.querySelector("#location-button");
const unitToggle = document.querySelector("#unit-toggle");
const statusMessage = document.querySelector("#status-message");
const weatherLayout = document.querySelector("#weather-content");

let temperatureUnit = "c";
let activeWeather = null;

const weatherDescriptions = {
  0: ["Clear sky", "☀️"],
  1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Foggy", "🌫️"],
  48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌧️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Rain showers", "🌦️"],
  81: ["Rain showers", "🌧️"],
  82: ["Heavy showers", "⛈️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm & hail", "⛈️"],
  99: ["Thunderstorm & hail", "⛈️"],
};

function weatherForCode(code) {
  return weatherDescriptions[code] || ["Unknown conditions", "🌡️"];
}

function displayTemperature(value) {
  const temperature = temperatureUnit === "f" ? (value * 9) / 5 + 32 : value;
  return `${Math.round(temperature)}°`;
}

function displayWind(value) {
  if (temperatureUnit === "c") {
    return `${Math.round(value)} km/h`;
  }
  return `${Math.round(value / 1.609)} mph`;
}

function formatClock(dateTime) {
  const time = dateTime.split("T")[1];
  if (!time) return "--:--";
  const [hours, minutes] = time.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatDay(dateString, options) {
  return new Date(`${dateString}T12:00:00`).toLocaleDateString([], options);
}

function setLoading(isLoading) {
  const button = searchForm.querySelector(".search-button");
  button.disabled = isLoading;
  button.innerHTML = isLoading ? "Loading..." : 'Explore <span aria-hidden="true">↗</span>';
  locationButton.disabled = isLoading;
  statusMessage.textContent = isLoading ? "Finding the latest forecast..." : "";
}

async function findCity(city) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({
    name: city,
    count: "1",
    language: "en",
    format: "json",
  });
  const response = await fetch(url);
  if (!response.ok) throw new Error("City search is temporarily unavailable.");
  const data = await response.json();
  if (!data.results?.length) throw new Error(`We couldn't find "${city}". Try another city.`);
  return data.results[0];
}

async function fetchWeather(location) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
    hourly: "temperature_2m,precipitation_probability,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max",
    timezone: "auto",
    forecast_days: "7",
  });
  const response = await fetch(url);
  if (!response.ok) throw new Error("The weather service is temporarily unavailable.");
  const data = await response.json();
  if (!data.current || !data.daily || !data.hourly) {
    throw new Error("The weather service returned incomplete forecast data.");
  }
  return data;
}

async function loadWeather(location) {
  setLoading(true);
  try {
    const weather = await fetchWeather(location);
    activeWeather = { location, weather };
    renderWeather(location, weather);
    statusMessage.textContent = "";
  } catch (error) {
    statusMessage.textContent = error.message || "Unable to load weather right now.";
  } finally {
    setLoading(false);
  }
}

async function searchCity(city) {
  setLoading(true);
  try {
    const location = await findCity(city);
    const weather = await fetchWeather(location);
    activeWeather = { location, weather };
    cityInput.value = location.name;
    renderWeather(location, weather);
    statusMessage.textContent = "";
  } catch (error) {
    statusMessage.textContent = error.message || "Unable to load weather right now.";
  } finally {
    setLoading(false);
  }
}

function renderWeather(location, weather) {
  const { current, daily, hourly } = weather;
  const [description] = weatherForCode(current.weather_code);
  const country = location.country ? `, ${location.country}` : "";
  const dayIndex = Math.max(0, daily.time.indexOf(current.time.slice(0, 10)));
  const rainIndex = Math.max(0, hourly.time.indexOf(current.time.slice(0, 13) + ":00"));

  document.body.dataset.weather = getWeatherMood(current.weather_code);
  document.body.dataset.period = current.is_day ? "day" : "night";
  weatherLayout.classList.remove("is-updating");
  window.requestAnimationFrame(() => weatherLayout.classList.add("is-updating"));
  window.setTimeout(() => weatherLayout.classList.remove("is-updating"), 1000);
  document.querySelector("#location-name").textContent = `${location.name}${country}`;
  document.querySelector("#current-date").textContent = new Date().toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  document.querySelector("#current-temperature").innerHTML =
    `${Math.round(temperatureUnit === "f" ? (current.temperature_2m * 9) / 5 + 32 : current.temperature_2m)}<span>°</span>`;
  document.querySelector("#current-condition").textContent = description;
  document.querySelector("#feels-like").textContent = displayTemperature(current.apparent_temperature);
  document.querySelector("#today-high").textContent = displayTemperature(daily.temperature_2m_max[dayIndex]);
  document.querySelector("#today-low").textContent = displayTemperature(daily.temperature_2m_min[dayIndex]);
  document.querySelector("#sunrise").textContent = formatClock(daily.sunrise[dayIndex]);
  document.querySelector("#sunset").textContent = formatClock(daily.sunset[dayIndex]);
  document.querySelector("#humidity").textContent = `${current.relative_humidity_2m}%`;
  document.querySelector("#wind-speed").textContent = displayWind(current.wind_speed_10m);
  document.querySelector("#rain-chance").textContent = `${hourly.precipitation_probability[rainIndex] ?? 0}%`;
  document.querySelector("#uv-index").textContent = Math.round(daily.uv_index_max[dayIndex] ?? 0);
  renderHourly(hourly, current.time);
  renderWeekly(daily);
}

function getWeatherMood(code) {
  if ([0, 1].includes(code)) return "clear";
  if ([2, 3].includes(code)) return "cloudy";
  if ([45, 48].includes(code)) return "fog";
  if (code >= 51 && code <= 67) return "rain";
  if (code >= 71 && code <= 86) return "snow";
  if (code >= 95) return "storm";
  return "clear";
}

function renderHourly(hourly, currentTime) {
  const currentHour = Math.max(0, hourly.time.findIndex((time) => time >= currentTime.slice(0, 13) + ":00"));
  const items = hourly.time.slice(currentHour, currentHour + 8);
  const list = document.querySelector("#hourly-list");
  list.innerHTML = items.map((time, offset) => {
    const index = currentHour + offset;
    const [description, icon] = weatherForCode(hourly.weather_code[index]);
    const label = offset === 0 ? "Now" : formatClock(time);
    return `
      <div class="hourly-item" title="${description}">
        <span class="hourly-time">${label}</span>
        <span class="hourly-icon" aria-hidden="true">${icon}</span>
        <strong class="hourly-temp">${displayTemperature(hourly.temperature_2m[index])}</strong>
        <span class="hourly-rain">💧 ${hourly.precipitation_probability[index] ?? 0}%</span>
      </div>`;
  }).join("");
}

function renderWeekly(daily) {
  const list = document.querySelector("#weekly-list");
  list.innerHTML = daily.time.map((date, index) => {
    const [description, icon] = weatherForCode(daily.weather_code[index]);
    const day = index === 0 ? "Today" : formatDay(date, { weekday: "short" });
    return `
      <div class="weekly-item" title="${description}">
        <span class="weekly-day">${day}</span>
        <span class="weekly-icon" aria-hidden="true">${icon}</span>
        <span class="weekly-temps">
          <strong>${displayTemperature(daily.temperature_2m_max[index])}</strong>
          <span>${displayTemperature(daily.temperature_2m_min[index])}</span>
        </span>
      </div>`;
  }).join("");
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (city) searchCity(city);
});

document.querySelectorAll(".city-chip").forEach((chip) => {
  chip.addEventListener("click", () => searchCity(chip.dataset.city));
});

unitToggle.addEventListener("click", () => {
  temperatureUnit = temperatureUnit === "c" ? "f" : "c";
  unitToggle.setAttribute("aria-pressed", String(temperatureUnit === "f"));
  unitToggle.querySelector('[data-unit="c"]').classList.toggle("is-active", temperatureUnit === "c");
  unitToggle.querySelector('[data-unit="f"]').classList.toggle("is-active", temperatureUnit === "f");
  if (activeWeather) renderWeather(activeWeather.location, activeWeather.weather);
});

locationButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    statusMessage.textContent = "Your browser doesn't support location access.";
    return;
  }
  statusMessage.textContent = "Getting your location...";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      loadWeather({
        name: "Your location",
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      cityInput.value = "";
    },
    () => {
      statusMessage.textContent = "Location access was unavailable. Search for a city instead.";
    },
    { timeout: 10000 },
  );
});

searchCity("New York");

if (window.matchMedia("(pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.addEventListener("pointermove", (event) => {
      const bounds = panel.getBoundingClientRect();
      panel.style.setProperty("--pointer-x", `${event.clientX - bounds.left}px`);
      panel.style.setProperty("--pointer-y", `${event.clientY - bounds.top}px`);
    });
  });
}
