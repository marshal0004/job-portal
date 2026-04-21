import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { StatusBadge } from '../applications/StatusBadge';
import { Select } from '../ui/Select';
import { Modal } from '../ui/Modal';
import { formatDate, getInitials } from '../../utils/formatters';
import { APPLICATION_STATUS_LIST } from '../../utils/constants';
import { FileText, MessageSquare, Mail } from 'lucide-react';
import { useState } from 'react';
import { saveApplicationNotes } from '../../api/employer';
import { toast } from 'sonner';

function ApplicantCard({ application, onStatusChange }) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState(application.notes || '');
  const [savingNotes, setSavingNotes] = useState(false);

  const handleSaveNotes = async () => {
    try {
      setSavingNotes(true);
      await saveApplicationNotes(application.id, notes);
      toast.success('Notes saved');
      setNotesOpen(false);
    } catch {
      toast.error('Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <>
      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-sm font-semibold">
                {getInitials(application.seeker_name || application.applicant_name || 'A')}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {application.seeker_name || application.applicant_name || 'Applicant'}
                </p>
                <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                  <Mail className="h-3 w-3" />
                  {application.seeker_email || application.applicant_email || ''}
                </p>
                {application.resume_url && (
                  <a
                    href={application.resume_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1 mt-1"
                  >
                    <FileText className="h-3 w-3" />
                    View Resume
                  </a>
                )}
                <p className="text-xs text-gray-400 mt-1">
                  Applied {formatDate(application.created_at || application.applied_at)}
                </p>
              </div>
            </div>
            <StatusBadge status={application.status} />
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-100">
            <Select
              value={application.status}
              onChange={(e) => onStatusChange(application.id, e.target.value)}
              className="text-xs py-1"
            >
              {APPLICATION_STATUS_LIST.filter((s) => !['WITHDRAWN'].includes(s.value)).map(
                (s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                )
              )}
            </Select>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setNotesOpen(true)}
            >
              <MessageSquare className="h-3 w-3 mr-1" />
              Notes
            </Button>
          </div>
        </CardContent>
      </Card>

      <Modal
        isOpen={notesOpen}
        onClose={() => setNotesOpen(false)}
        title="Applicant Notes"
        size="md"
      >
        <textarea
          className="w-full rounded-lg border border-gray-300 p-3 text-sm min-h-[120px] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add notes about this applicant..."
        />
        <div className="flex justify-end gap-2 mt-3">
          <Button variant="outline" onClick={() => setNotesOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSaveNotes} loading={savingNotes}>
            Save Notes
          </Button>
        </div>
      </Modal>
    </>
  );
}

export { ApplicantCard };
