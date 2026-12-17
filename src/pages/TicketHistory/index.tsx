import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import Loader from 'components/Loader';
import { getCurrentUserFn } from 'services/authentication';
import { Calendar, Clock, RotateCcw, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface TicketHistoryProps {
  agentId?: number | null;
}

const TicketHistory: React.FC<TicketHistoryProps> = ({ agentId }) => {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [slaFilter, setSlaFilter] = useState('all');
  const hasFetched = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!agentId || hasFetched.current) return;

    const fetchTickets = async () => {
      try {
        setLoading(true);
        const data = await getCurrentUserFn();
        setTickets(data?.user?.tickets || []);
        hasFetched.current = true;
      } catch (err: any) {
        toast.error(err.message || 'Something went wrong');
      } finally {
        setLoading(false);
      }
    };

    fetchTickets();
  }, [agentId]);

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach(t => {
      if (t.status) set.add(t.status);
    });
    return Array.from(set);
  }, [tickets]);

  const priorityOptions = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach(t => {
      const p = t.sla_priority?.priority || t.priority;
      if (p) set.add(p);
    });
    return Array.from(set);
  }, [tickets]);

  const slaOptions = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach(t => {
      if (t.sla_status) set.add(t.sla_status);
    });
    return Array.from(set);
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter(ticket => {
      const priority = ticket.sla_priority?.priority || ticket.priority || '';
      const matchesSearch =
        !q ||
        (ticket.ticket_number || '').toLowerCase().includes(q) ||
        (ticket.subject || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter;
      const matchesPriority = priorityFilter === 'all' || priority === priorityFilter;
      const matchesSla = slaFilter === 'all' || ticket.sla_status === slaFilter;
      return matchesSearch && matchesStatus && matchesPriority && matchesSla;
    });
  }, [tickets, searchQuery, statusFilter, priorityFilter, slaFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'all' || priorityFilter !== 'all' || slaFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setSlaFilter('all');
  };

  if (loading) return <Loader variant="orbital" size="md" text="Loading ticket history..." />;

  if (tickets.length === 0) return <p className="text-center py-10 text-gray-500">No tickets found.</p>;

  return (
    <div className="space-y-5">
      {/* Filters Bar */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by ticket # or subject..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="all">All Statuses</option>
            {statusOptions.map(status => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="all">All Priorities</option>
            {priorityOptions.map(priority => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>

          <select
            value={slaFilter}
            onChange={e => setSlaFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="all">All SLA</option>
            {slaOptions.map(sla => (
              <option key={sla} value={sla}>
                {sla}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
          <span>
            Showing <strong className="text-gray-800">{filteredTickets.length}</strong> of{' '}
            <strong className="text-gray-800">{tickets.length}</strong> tickets
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-700 font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Tickets Grid */}
      {filteredTickets.length === 0 ? (
        <p className="text-center py-10 text-gray-500">No tickets match the selected filters.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTickets.map(ticket => {
            const priority = ticket.sla_priority?.priority || ticket.priority || 'Normal';
            const status = ticket.status || 'Open';

            let borderColorClass = 'border-green-500';
            if (priority === 'High' || priority === 'Urgent') borderColorClass = 'border-red-500';
            else if (priority === 'Medium') borderColorClass = 'border-yellow-500';

            return (
              <div
                key={ticket.id}
                className={`relative bg-white rounded-2xl border ${borderColorClass} shadow-sm hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between`}
              >
                <div>
                  {/* Status Badge */}
                  <span
                    className={`absolute top-3 right-3 text-xs px-3 py-1 rounded-full font-medium
                      ${
                        status.toLowerCase() === 'open'
                          ? 'bg-green-100 text-green-700'
                          : status.toLowerCase() === 'closed' || status.toLowerCase() === 'resolved'
                          ? 'bg-gray-200 text-gray-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}
                  >
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </span>

                  {/* Ticket Number */}
                  <p className="text-sm text-gray-500 font-medium mb-1">Ticket No: #{ticket.ticket_number}</p>

                  {/* Priority Badge */}
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full mb-3
                      ${
                        priority === 'High' || priority === 'Urgent'
                          ? 'bg-red-100 text-red-700'
                          : priority === 'Medium'
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-green-100 text-green-700'
                      }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-current"></span>
                    {priority.charAt(0).toUpperCase() + priority.slice(1)}
                  </span>

                  {/* Subject */}
                  <h3 className="text-base font-semibold text-gray-900 mb-2 line-clamp-2">{ticket.subject}</h3>

                  {/* SLA + Source */}
                  <div className="text-sm text-gray-600 mb-3 space-y-0.5">
                    <p>
                      SLA:{' '}
                      <span
                        className={`font-medium ${
                          (ticket.sla_status || '').toLowerCase() === 'breached' ? 'text-red-600' : 'text-green-600'
                        }`}
                      >
                        {ticket.sla_status || 'N/A'}
                      </span>
                    </p>
                    <p>Source: {ticket.source || 'N/A'}</p>
                  </div>
                </div>

                <div>
                  {/* Dates with Icons */}
                  <div className="flex justify-between text-xs text-gray-500 border-t pt-2">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {new Date(ticket.updated_at).toLocaleDateString()}
                    </span>
                  </div>

                  {/* CTA */}
                  <button
                    type="button"
                    onClick={() => navigate(`/tickets/${ticket.id}`)}
                    className="mt-4 block w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 font-medium text-sm text-center transition-colors"
                  >
                    View Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TicketHistory;
