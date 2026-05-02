import { Log } from "../logging_middleware/logger.js";

const NOTIFICATIONS_API_URL = "http://20.207.122.201/evaluation-service/notifications";
const DEFAULT_LIMIT = 10;

const TYPE_WEIGHT = {
  Placement: 3,
  Result: 2,
  Event: 1
};

function getAuthToken() {
  if (typeof process === "undefined") {
    return "";
  }

  return process.env.AUTH_TOKEN || process.env.ACCESS_TOKEN || process.env.TOKEN || "";
}

function getNotificationScore(notification) {
  const typeWeight = TYPE_WEIGHT[notification.Type] || 0;
  const timestamp = new Date(notification.Timestamp).getTime();

  return {
    typeWeight,
    timestamp: Number.isNaN(timestamp) ? 0 : timestamp
  };
}

function comparePriority(left, right) {
  const leftScore = getNotificationScore(left);
  const rightScore = getNotificationScore(right);

  if (leftScore.typeWeight !== rightScore.typeWeight) {
    return leftScore.typeWeight - rightScore.typeWeight;
  }

  return leftScore.timestamp - rightScore.timestamp;
}

class MinHeap {
  constructor(compare) {
    this.items = [];
    this.compare = compare;
  }

  size() {
    return this.items.length;
  }

  peek() {
    return this.items[0];
  }

  push(item) {
    this.items.push(item);
    this.heapifyUp(this.items.length - 1);
  }

  replaceRoot(item) {
    this.items[0] = item;
    this.heapifyDown(0);
  }

  toSortedArray() {
    return [...this.items].sort((left, right) => this.compare(right, left));
  }

  heapifyUp(index) {
    let currentIndex = index;

    while (currentIndex > 0) {
      const parentIndex = Math.floor((currentIndex - 1) / 2);

      if (this.compare(this.items[currentIndex], this.items[parentIndex]) >= 0) {
        break;
      }

      this.swap(currentIndex, parentIndex);
      currentIndex = parentIndex;
    }
  }

  heapifyDown(index) {
    let currentIndex = index;

    while (true) {
      const leftChildIndex = currentIndex * 2 + 1;
      const rightChildIndex = currentIndex * 2 + 2;
      let smallestIndex = currentIndex;

      if (
        leftChildIndex < this.items.length &&
        this.compare(this.items[leftChildIndex], this.items[smallestIndex]) < 0
      ) {
        smallestIndex = leftChildIndex;
      }

      if (
        rightChildIndex < this.items.length &&
        this.compare(this.items[rightChildIndex], this.items[smallestIndex]) < 0
      ) {
        smallestIndex = rightChildIndex;
      }

      if (smallestIndex === currentIndex) {
        break;
      }

      this.swap(currentIndex, smallestIndex);
      currentIndex = smallestIndex;
    }
  }

  swap(leftIndex, rightIndex) {
    const temp = this.items[leftIndex];
    this.items[leftIndex] = this.items[rightIndex];
    this.items[rightIndex] = temp;
  }
}

export function getTopPriorityNotifications(notifications, limit = DEFAULT_LIMIT) {
  const heap = new MinHeap(comparePriority);

  for (const notification of notifications) {
    if (heap.size() < limit) {
      heap.push(notification);
      continue;
    }

    if (comparePriority(notification, heap.peek()) > 0) {
      heap.replaceRoot(notification);
    }
  }

  return heap.toSortedArray();
}

export async function fetchNotifications() {
  const token = getAuthToken();

  if (!token) {
    await Log("frontend", "error", "auth", "missing authorization token for notifications API");
    throw new Error("Set AUTH_TOKEN, ACCESS_TOKEN, or TOKEN before running Stage 1.");
  }

  await Log("frontend", "info", "api", "fetching notifications for stage 1 priority inbox");

  const response = await fetch(NOTIFICATIONS_API_URL, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${token}`
    }
  });

  if (!response.ok) {
    await Log("frontend", "error", "api", `notifications API failed with status ${response.status}`);
    throw new Error(`Notifications API failed with status ${response.status}`);
  }

  const data = await response.json();
  const notifications = Array.isArray(data.notifications) ? data.notifications : [];

  await Log("frontend", "info", "api", `received ${notifications.length} notifications`);
  return notifications;
}

function formatNotification(notification, index) {
  const rank = String(index + 1).padStart(2, "0");
  return `${rank}. [${notification.Type}] ${notification.Message} - ${notification.Timestamp} (${notification.ID})`;
}

async function main() {
  try {
    const limit = Number(process.argv[2]) || DEFAULT_LIMIT;
    const notifications = await fetchNotifications();
    const topNotifications = getTopPriorityNotifications(notifications, limit);

    await Log("frontend", "info", "utils", `calculated top ${limit} priority notifications`);

    process.stdout.write(`Top ${limit} Priority Notifications\n`);
    process.stdout.write("Priority: Placement > Result > Event, then newest first\n\n");
    process.stdout.write(topNotifications.map(formatNotification).join("\n"));
    process.stdout.write("\n");
  } catch (error) {
    await Log("frontend", "fatal", "utils", error.message);
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

if (typeof process !== "undefined" && import.meta.url === `file://${process.argv[1]}`) {
  main();
}
