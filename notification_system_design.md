# Stage 1

## Problem

The campus notifications service receives a high volume of notifications for placements, results, and events. Users can miss important unread notifications when every item is shown in simple arrival order. Stage 1 introduces a Priority Inbox that returns the top 10 most important notifications from the notification API response.

## Priority Rules

Notifications are ranked by two factors:

1. Type weight: `Placement > Result > Event`
2. Recency: if two notifications have the same type, the newer timestamp is ranked higher

The implemented weights are:
Placement: 3
Result: 2
Event: 1

This means a placement notification is always preferred over result and event notifications. Within the same notification type, the latest timestamp is preferred.

## Implementation

The Stage 1 solution is implemented in `notification_app_fe_folder/stage1.js`.

The file contains:

- `fetchNotifications()`: calls the protected notifications API using the authorization token.
- `getTopPriorityNotifications(notifications, limit)`: returns the top priority notifications.
- `MinHeap`: keeps only the best `n` notifications while scanning the input.

The API used is:

```text
GET http://20.207.122.201/evaluation-service/notifications
```

The API is protected, so the script expects the token in one of these environment variables:

```text
AUTH_TOKEN
ACCESS_TOKEN
TOKEN
```

Run the Stage 1 solution with:

```bash
npm run stage1
```

## Efficient Approach

For a small fixed value like 10, sorting all notifications would work. However, the requirement says new notifications will continue to arrive, so the solution uses a min-heap of size `n`.

The heap stores the current best `n` notifications. The lowest-priority notification among those `n` items stays at the heap root. For every incoming notification:

- If the heap has fewer than `n` items, insert it.
- If the heap is full and the incoming notification has higher priority than the heap root, replace the root.
- If the incoming notification has lower priority, ignore it.

This keeps the top `n` notifications efficiently without sorting the full stream every time.

## Complexity

For `m` notifications and a requested inbox size of `n`:

- Time complexity: `O(m log n)`
- Space complexity: `O(n)`

For the required top 10 inbox, this stays efficient even as more notifications arrive.

## Logging

The solution uses the reusable logging middleware from `logging_middleware/logger.js`. It logs important lifecycle events such as fetching notifications, API failures, missing authorization tokens, and successful priority calculation.

## Output

Command used:

```bash
AUTH_TOKEN="hidden" npm run stage1
```

Terminal output:

```text
Top 10 Priority Notifications
Priority: Placement > Result > Event, then newest first

01. [Placement] Amazon.com Inc. hiring - 2026-05-02 02:42:51 (99dea62a-0026-4c4a-8fe7-6bbd40d08738)
02. [Placement] Marvell Technology Inc. hiring - 2026-05-01 21:41:51 (4dcd8a66-48b1-4d89-aee1-da7207910450)
03. [Placement] Alphabet Inc. Class A hiring - 2026-05-01 19:42:39 (fc43df88-1abb-44f8-b347-89cba707ced6)
04. [Placement] PayPal Holdings Inc. hiring - 2026-05-01 15:12:21 (352ae791-5685-4d40-92e0-1559de40ed0c)
05. [Placement] Amgen Inc. hiring - 2026-05-01 11:43:03 (8a108f5e-528d-4973-93e1-7cbf34e4ef58)
06. [Placement] Amgen Inc. hiring - 2026-05-01 06:41:09 (74bfa79f-5702-4a14-8492-8e51f0e6f8cb)
07. [Result] project-review - 2026-05-02 01:12:09 (61097cc2-6d0a-4c33-8b00-d8d0312507b3)
08. [Result] internal - 2026-05-02 01:11:21 (cbfb1b5d-8c42-4ddc-a580-abfd51512fb7)
09. [Result] mid-sem - 2026-05-01 23:12:27 (f09f5967-dc5a-4515-a8e6-61cfe3fb16cf)
10. [Result] end-sem - 2026-05-01 22:11:45 (d16145bc-36eb-4b19-a33b-50135d39330a)
```

Screenshot:

![Stage 1 terminal output](screenshots/stage1.png)

# Stage 2

## Frontend Scope

Stage 2 implements a responsive React application for the campus notifications platform. The app displays all notifications and provides a separate Priority Inbox page for limited top `n` notifications.

The frontend is implemented inside `notification_app_fe_folder`.

## Requirements Covered

- React application running on `http://localhost:3000`
- Material UI based interface
- All notifications page
- Priority Inbox page
- Top `n` priority selection with values `10`, `15`, and `20`
- Notification type filtering for `Event`, `Result`, and `Placement`
- New versus viewed notification tracking using browser `localStorage`
- Protected notifications API access with authorization token
- Logging middleware integration across API, page, state, and error flows

## API Usage

The application calls:

```text
GET http://20.207.122.201/evaluation-service/notifications
```

During local browser development, the React app uses a Vite proxy and calls `/evaluation-service/notifications`. The proxy forwards the request to the test server above and avoids browser CORS failures.

For Stage 2 filters, the app sends the provided query parameters:

```text
limit
page
notification_type
```

The application reads the authorization token from:

```text
VITE_AUTH_TOKEN
localStorage token
localStorage access_token
```

No registration or login flow is implemented because the Stage 2 instructions assume pre-authorised access.

## Pages

### All Notifications

This page displays API notifications with controls for:

- notification type
- page size
- page number
- marking visible notifications as viewed

### Priority Inbox

This page fetches a broader notification source from the API, reuses the Stage 1 priority algorithm, and displays the highest-priority notifications. Priority is calculated as:

```text
Placement > Result > Event
```

When notification types match, the newest timestamp is ranked first.

## Viewed State

Viewed notifications are stored locally using notification IDs. This avoids needing a database while still distinguishing new and already viewed notifications in the browser.

```text
viewed_notification_ids
```

## Run Instructions

Create a local `.env` file and paste the access token:

```bash
cp notification_app_fe_folder/.env
```

Then run:

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

Screenshot:

![Stage 2 output](screenshots/stage21.png)
![Stage 2 output](screenshots/stage22.png)
![Stage 2 output](screenshots/stage23.png)
![Stage 2 output](screenshots/stage24.png)
