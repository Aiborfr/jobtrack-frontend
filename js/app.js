import { api, ApiError } from "./api.js";

const { createApp } = Vue;

const STATUSES = ["saved", "applied", "interview", "offer", "rejected"];

const emptyForm = () => ({
  company: "",
  position: "",
  location: "",
  link: "",
  status: "saved",
  deadline: "",
  notes: "",
});

createApp({
  data() {
    return {
      statuses: STATUSES,
      // auth
      user: null,
      authMode: "login",
      authForm: { email: "", password: "", full_name: "" },
      authError: "",
      authBusy: false,
      // list screen: four states -> loading, error, empty, data
      loading: false,
      error: "",
      applications: [],
      total: 0,
      filters: { q: "", status: "", sort: "-created_at" },
      limit: 10,
      offset: 0,
      stats: null,
      // form (create / edit)
      showForm: false,
      editingId: null,
      form: emptyForm(),
      formError: "",
      saving: false,
      // detail panel
      selected: null,
      toast: "",
    };
  },

  computed: {
    page() {
      return Math.floor(this.offset / this.limit) + 1;
    },
    pages() {
      return Math.max(1, Math.ceil(this.total / this.limit));
    },
    hasFilters() {
      return this.filters.q || this.filters.status;
    },
  },

  methods: {
    // ---------- auth ----------
    async submitAuth() {
      this.authError = "";
      this.authBusy = true;
      try {
        if (this.authMode === "register") {
          await api.register(this.authForm);
        }
        const { access_token } = await api.login(this.authForm.email, this.authForm.password);
        localStorage.setItem("jobtrack_token", access_token);
        await this.loadUser();
      } catch (e) {
        this.authError = e.message;
      } finally {
        this.authBusy = false;
      }
    },
    async loadUser() {
      if (!localStorage.getItem("jobtrack_token")) return;
      try {
        this.user = await api.me();
        this.refresh();
      } catch (e) {
        this.logout();
      }
    },
    logout() {
      localStorage.removeItem("jobtrack_token");
      this.user = null;
      this.applications = [];
      this.stats = null;
    },
    handleError(e) {
      if (e instanceof ApiError && e.status === 401) {
        this.logout();
        this.authError = "Your session expired. Please log in again.";
        return;
      }
      this.error = e.message;
    },

    // ---------- data ----------
    refresh() {
      this.load();
      this.loadStats();
    },
    async load() {
      this.loading = true;
      this.error = "";
      try {
        const page = await api.list({ ...this.filters, limit: this.limit, offset: this.offset });
        this.applications = page.items;
        this.total = page.total;
      } catch (e) {
        this.handleError(e);
      } finally {
        this.loading = false;
      }
    },
    async loadStats() {
      try {
        this.stats = await api.stats();
      } catch (e) {
        this.handleError(e);
      }
    },
    applyFilters() {
      this.offset = 0;
      this.load();
    },
    clearFilters() {
      this.filters = { q: "", status: "", sort: "-created_at" };
      this.applyFilters();
    },
    filterByStatus(status) {
      this.filters.status = this.filters.status === status ? "" : status;
      this.applyFilters();
    },
    goTo(page) {
      this.offset = (page - 1) * this.limit;
      this.load();
    },

    // ---------- create / edit ----------
    openCreate() {
      this.editingId = null;
      this.form = emptyForm();
      this.formError = "";
      this.showForm = true;
    },
    openEdit(app) {
      this.editingId = app.id;
      this.form = {
        ...emptyForm(),
        ...Object.fromEntries(Object.entries(app).map(([k, v]) => [k, v ?? ""])),
      };
      this.formError = "";
      this.showForm = true;
      this.selected = null;
    },
    async saveForm() {
      this.formError = "";
      this.saving = true;
      // empty text -> null, so optional fields are really cleared
      const data = {};
      for (const key of Object.keys(emptyForm())) {
        const value = typeof this.form[key] === "string" ? this.form[key].trim() : this.form[key];
        data[key] = value === "" ? null : value;
      }
      try {
        if (this.editingId) {
          await api.update(this.editingId, data);
          this.notify("Application updated");
        } else {
          await api.create(data);
          this.notify("Application added");
        }
        this.showForm = false;
        this.refresh();
      } catch (e) {
        if (e.status === 401) return this.handleError(e);
        this.formError = e.message;
      } finally {
        this.saving = false;
      }
    },
    async changeStatus(app, status) {
      try {
        const updated = await api.update(app.id, { status });
        Object.assign(app, updated);
        if (this.selected?.id === app.id) this.selected = updated;
        this.loadStats();
        this.notify(`Moved to ${status}`);
      } catch (e) {
        this.handleError(e);
      }
    },
    async remove(app) {
      if (!confirm(`Delete the application for ${app.position} at ${app.company}?`)) return;
      try {
        await api.remove(app.id);
        this.selected = null;
        if (this.applications.length === 1 && this.offset > 0) this.offset -= this.limit;
        this.notify("Application deleted");
        this.refresh();
      } catch (e) {
        this.handleError(e);
      }
    },

    // ---------- helpers ----------
    notify(message) {
      this.toast = message;
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => (this.toast = ""), 2500);
    },
    daysLeft(deadline) {
      if (!deadline) return null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return Math.round((new Date(deadline + "T00:00:00") - today) / 86400000);
    },
    deadlineLabel(app) {
      const d = this.daysLeft(app.deadline);
      if (d === null) return "—";
      if (d < 0) return `${-d} d overdue`;
      if (d === 0) return "today";
      return `in ${d} d`;
    },
    deadlineClass(app) {
      const d = this.daysLeft(app.deadline);
      if (d === null || ["offer", "rejected"].includes(app.status)) return "";
      if (d < 0) return "overdue";
      if (d <= 7) return "soon";
      return "";
    },
    formatDate(value) {
      return value ? new Date(value).toLocaleDateString() : "—";
    },
  },

  mounted() {
    this.loadUser();
  },
}).mount("#app");
