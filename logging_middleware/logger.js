const LOG_API_URL =
  typeof window === "undefined"
    ? "http://20.207.122.201/evaluation-service/logs"
    : "/evaluation-service/logs";

function getAuthToken() {
  if (typeof localStorage !== "undefined") {
    return localStorage.getItem("token") || localStorage.getItem("access_token");
  }

  if (typeof process !== "undefined") {
    return process.env.AUTH_TOKEN || process.env.ACCESS_TOKEN || process.env.TOKEN;
  }

  return "";
}

export async function Log(stack, level, pkg, message) {
  const token = getAuthToken();

  if (!token) {
    return;
  }

  try {
    await fetch(LOG_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        stack,
        level,
        package: pkg,
        message
      })
    });
  } catch (error) {
  }
}
