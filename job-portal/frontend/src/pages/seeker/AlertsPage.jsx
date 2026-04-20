import { useState, useEffect } from 'react';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { getAlerts, createAlert, deleteAlert } from '../../api/notifications';
import { EMPLOYMENT_TYPES, WORK_MODELS, EXPERIENCE_LEVELS } from '../../utils/constants';
import { Bell, Trash2, Plus, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    keyword: '',
    location: '',
    employment_type: '',
    work_model: '',
  });

  const fetchAlerts = () => {
    setLoading(true);
    getAlerts()
      .then((res) => setAlerts(res.data.items || res.data || []))
      .catch(() => toast.error('Failed to load alerts'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setCreating(true);
      await createAlert(form);
      toast.success('Alert created');
      setShowForm(false);
      setForm({ keyword: '', location: '', employment_type: '', work_model: '' });
      fetchAlerts();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create alert');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      setDeleting(true);
      await deleteAlert(deleteId);
      toast.success('Alert deleted');
      fetchAlerts();
    } catch {
      toast.error('Failed to delete alert');
    } finally {
      setDeleting(false);
      setDeleteId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1 min-w-0 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Job Alerts</h1>
              <p className="text-gray-500 mt-1">Get notified about new jobs matching your criteria</p>
            </div>
            <Button onClick={() => setShowForm(!showForm)}>
              <Plus className="h-4 w-4 mr-1" />
              New Alert
            </Button>
          </div>

          {showForm && (
            <Card>
              <CardHeader>
                <CardTitle>Create Job Alert</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreate} className="space-y-4">
                  <Input
                    label="Keyword"
                    value={form.keyword}
                    onChange={(e) => setForm({ ...form, keyword: e.target.value })}
                    placeholder="e.g. Frontend Developer"
                  />
                  <Input
                    label="Location"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g. San Francisco"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Select
                      label="Employment Type"
                      value={form.employment_type}
                      onChange={(e) => setForm({ ...form, employment_type: e.target.value })}
                    >
                      <option value="">Any</option>
                      {EMPLOYMENT_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </Select>
                    <Select
                      label="Work Model"
                      value={form.work_model}
                      onChange={(e) => setForm({ ...form, work_model: e.target.value })}
                    >
                      <option value="">Any</option>
                      {WORK_MODELS.map((m) => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex justify-end gap-3">
                    <Button variant="outline" type="button" onClick={() => setShowForm(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={creating}>
                      Create Alert
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {loading ? (
            <PageLoader />
          ) : alerts.length === 0 ? (
            <EmptyState
              icon={AlertCircle}
              title="No job alerts"
              description="Create alerts to get notified when matching jobs are posted."
            />
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => (
                <Card key={alert.id}>
                  <CardContent className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-blue-50 p-2">
                        <Bell className="h-4 w-4 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">
                          {alert.keyword || 'All jobs'}
                        </p>
                        <p className="text-sm text-gray-500">
                          {[alert.location, alert.employment_type, alert.work_model]
                            .filter(Boolean)
                            .join(' · ') || 'No filters'}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700"
                      onClick={() => setDeleteId(alert.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Alert"
        message="Are you sure you want to delete this job alert?"
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}

export { AlertsPage };
