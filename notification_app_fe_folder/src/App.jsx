import React, { useEffect, useMemo, useState } from "react";
import AppBar from "@mui/material/AppBar";
import Alert from "@mui/material/Alert";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import FormControl from "@mui/material/FormControl";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import EventIcon from "@mui/icons-material/Event";
import NotificationsIcon from "@mui/icons-material/Notifications";
import RefreshIcon from "@mui/icons-material/Refresh";
import SchoolIcon from "@mui/icons-material/School";
import WorkIcon from "@mui/icons-material/Work";
import { Log } from "../../logging_middleware/logger.js";
import { getTopPriorityNotifications } from "../stage1.js";
import "./styles.css";

const API_URL = "/evaluation-service/notifications";
const VIEWED_STORAGE_KEY = "viewed_notification_ids";
const TYPE_OPTIONS = ["All", "Event", "Result", "Placement"];
const PAGE_LIMITS = [10, 15, 20];

function getStoredToken() {
  return (
    import.meta.env.VITE_AUTH_TOKEN ||
    localStorage.getItem("token") ||
    localStorage.getItem("access_token") ||
    ""
  );
}

function getViewedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(VIEWED_STORAGE_KEY) || "[]"));
  } catch (error) {
    return new Set();
  }
}

function saveViewedIds(viewedIds) {
  localStorage.setItem(VIEWED_STORAGE_KEY, JSON.stringify([...viewedIds]));
}

function normalizeNotification(notification) {
  const type = notification.Type || notification.type || "Event";

  return {
    ID: notification.ID || notification.id || crypto.randomUUID(),
    Type: TYPE_OPTIONS.includes(type) ? type : "Event",
    Message: notification.Message || notification.message || "Untitled notification",
    Timestamp: notification.Timestamp || notification.timestamp || ""
  };
}

function getTypeIcon(type) {
  if (type === "Placement") {
    return <WorkIcon fontSize="small" />;
  }

  if (type === "Result") {
    return <SchoolIcon fontSize="small" />;
  }

  return <EventIcon fontSize="small" />;
}

function getTypeColor(type) {
  if (type === "Placement") {
    return "primary";
  }

  if (type === "Result") {
    return "secondary";
  }

  return "warning";
}

function formatTimestamp(timestamp) {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function buildNotificationsUrl({ page, limit, type }) {
  const url = new URL(API_URL, window.location.origin);
  url.searchParams.set("page", String(page));
  url.searchParams.set("limit", String(limit));

  if (type !== "All") {
    url.searchParams.set("notification_type", type);
  }

  return url.toString();
}

function NotificationCard({ notification, isViewed, onMarkViewed }) {
  const typeClass = notification.Type.toLowerCase();

  return (
    <Paper
      className={`notification-card ${isViewed ? "is-viewed" : "is-new"}`}
      elevation={0}
      component="article"
    >
      <Stack direction="row" alignItems="flex-start" spacing={2}>
        <Box className={`type-icon type-${typeClass}`}>
          {getTypeIcon(notification.Type)}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip
              size="small"
              color={getTypeColor(notification.Type)}
              label={notification.Type}
              variant={isViewed ? "outlined" : "filled"}
            />
            {!isViewed && <Chip size="small" color="error" label="New" />}
          </Stack>
          <Typography variant="h2" className="notification-title">
            {notification.Message}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {formatTimestamp(notification.Timestamp)}
          </Typography>
          <Typography variant="caption" color="text.secondary" className="notification-id">
            {notification.ID}
          </Typography>
        </Box>
        <Tooltip title={isViewed ? "Already viewed" : "Mark as viewed"}>
          <span>
            <IconButton
              color="primary"
              disabled={isViewed}
              aria-label="mark as viewed"
              onClick={() => onMarkViewed(notification.ID)}
            >
              <DoneAllIcon />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    </Paper>
  );
}

function EmptyState({ message }) {
  return (
    <Paper className="empty-state" elevation={0}>
      <NotificationsIcon color="disabled" />
      <Typography color="text.secondary">{message}</Typography>
    </Paper>
  );
}

function App() {
  const [pageView, setPageView] = useState("all");
  const [notifications, setNotifications] = useState([]);
  const [viewedIds, setViewedIds] = useState(getViewedIds);
  const [typeFilter, setTypeFilter] = useState("All");
  const [priorityTypeFilter, setPriorityTypeFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [priorityLimit, setPriorityLimit] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !viewedIds.has(notification.ID)).length,
    [notifications, viewedIds]
  );

  const priorityNotifications = useMemo(() => {
    const source =
      priorityTypeFilter === "All"
        ? notifications
        : notifications.filter((notification) => notification.Type === priorityTypeFilter);

    return getTopPriorityNotifications(source, priorityLimit);
  }, [notifications, priorityLimit, priorityTypeFilter]);

  async function fetchNotifications() {
    const token = getStoredToken();

    if (!token) {
      setError("Authorization token missing. Set VITE_AUTH_TOKEN in .env or store token/access_token in localStorage.");
      await Log("frontend", "error", "auth", "stage 2 notifications token missing");
      return;
    }

    setLoading(true);
    setError("");
    await Log("frontend", "info", "api", `fetching notifications page ${page} limit ${limit} type ${typeFilter}`);

    try {
      const response = await fetch(buildNotificationsUrl({ page, limit, type: typeFilter }), {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`Notifications API failed with status ${response.status}`);
      }

      const data = await response.json();
      const nextNotifications = Array.isArray(data.notifications)
        ? data.notifications.map(normalizeNotification)
        : [];
      setNotifications(nextNotifications);
      await Log("frontend", "info", "api", `loaded ${nextNotifications.length} notifications`);
    } catch (fetchError) {
      setError(fetchError.message);
      await Log("frontend", "error", "api", fetchError.message);
    } finally {
      setLoading(false);
    }
  }

  function markViewed(notificationId) {
    const nextViewedIds = new Set(viewedIds);
    nextViewedIds.add(notificationId);
    setViewedIds(nextViewedIds);
    saveViewedIds(nextViewedIds);
    Log("frontend", "info", "state", `notification marked viewed ${notificationId}`);
  }

  function markAllViewed() {
    const nextViewedIds = new Set(viewedIds);
    notifications.forEach((notification) => nextViewedIds.add(notification.ID));
    setViewedIds(nextViewedIds);
    saveViewedIds(nextViewedIds);
    Log("frontend", "info", "state", "visible notifications marked viewed");
  }

  useEffect(() => {
    fetchNotifications();
  }, [page, limit, typeFilter]);

  return (
    <Box className="app-shell">
      <AppBar position="sticky" color="inherit" elevation={0} className="topbar">
        <Toolbar>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h1">Campus Notifications</Typography>
            <Typography variant="body2" color="text.secondary">
              Priority inbox and notification tracking
            </Typography>
          </Box>
          <Tooltip title="Refresh notifications">
            <IconButton
              color="primary"
              onClick={fetchNotifications}
              aria-label="refresh notifications"
            >
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" className="content">
        <Paper elevation={0} className="summary-panel">
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={4}>
              <Typography variant="body2" color="text.secondary">
                Visible notifications
              </Typography>
              <Typography variant="h2">{notifications.length}</Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="body2" color="text.secondary">
                New in current view
              </Typography>
              <Badge color="error" badgeContent={unreadCount} max={99}>
                <NotificationsIcon color="primary" />
              </Badge>
            </Grid>
            <Grid item xs={12} md={4}>
              <Button startIcon={<DoneAllIcon />} variant="outlined" onClick={markAllViewed} fullWidth>
                Mark Visible Viewed
              </Button>
            </Grid>
          </Grid>
        </Paper>

        {error && (
          <Alert severity="error" className="alert">
            {error}
          </Alert>
        )}

        <Paper elevation={0} className="tabs-panel">
          <Tabs
            value={pageView}
            onChange={(_, nextView) => {
              setPageView(nextView);
              Log("frontend", "info", "page", `changed page to ${nextView}`);
            }}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab value="all" icon={<NotificationsIcon />} iconPosition="start" label="All Notifications" />
            <Tab value="priority" icon={<WorkIcon />} iconPosition="start" label="Priority Inbox" />
          </Tabs>
        </Paper>

        {pageView === "all" && (
          <Stack spacing={2}>
            <Paper elevation={0} className="controls-panel">
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Type</InputLabel>
                    <Select
                      label="Type"
                      value={typeFilter}
                      onChange={(event) => {
                        setTypeFilter(event.target.value);
                        setPage(1);
                      }}
                    >
                      {TYPE_OPTIONS.map((type) => (
                        <MenuItem key={type} value={type}>
                          {type}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6} sm={4}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Limit</InputLabel>
                    <Select label="Limit" value={limit} onChange={(event) => setLimit(Number(event.target.value))}>
                      {PAGE_LIMITS.map((option) => (
                        <MenuItem key={option} value={option}>
                          {option}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6} sm={4}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Page"
                    type="number"
                    value={page}
                    inputProps={{ min: 1 }}
                    onChange={(event) => setPage(Math.max(1, Number(event.target.value) || 1))}
                  />
                </Grid>
              </Grid>
            </Paper>

            {loading ? (
              <Box className="loading-row">
                <CircularProgress size={28} />
              </Box>
            ) : notifications.length ? (
              notifications.map((notification) => (
                <NotificationCard
                  key={notification.ID}
                  notification={notification}
                  isViewed={viewedIds.has(notification.ID)}
                  onMarkViewed={markViewed}
                />
              ))
            ) : (
              <EmptyState message="No notifications found for the selected filters." />
            )}
          </Stack>
        )}

        {pageView === "priority" && (
          <Stack spacing={2}>
            <Paper elevation={0} className="controls-panel">
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Priority Type</InputLabel>
                    <Select
                      label="Priority Type"
                      value={priorityTypeFilter}
                      onChange={(event) => setPriorityTypeFilter(event.target.value)}
                    >
                      {TYPE_OPTIONS.map((type) => (
                        <MenuItem key={type} value={type}>
                          {type}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Top N</InputLabel>
                    <Select
                      label="Top N"
                      value={priorityLimit}
                      onChange={(event) => setPriorityLimit(Number(event.target.value))}
                    >
                      {PAGE_LIMITS.map((option) => (
                        <MenuItem key={option} value={option}>
                          {option}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </Paper>

            {priorityNotifications.length ? (
              priorityNotifications.map((notification) => (
                <NotificationCard
                  key={notification.ID}
                  notification={notification}
                  isViewed={viewedIds.has(notification.ID)}
                  onMarkViewed={markViewed}
                />
              ))
            ) : (
              <EmptyState message="No priority notifications available in the current data set." />
            )}
          </Stack>
        )}
      </Container>
    </Box>
  );
}

export default App;
