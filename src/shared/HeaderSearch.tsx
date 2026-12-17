// TicketSearchDropdown.tsx
import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { InlineLoader } from '../components/Loader';
import { useNavigate } from 'react-router-dom';
import { ticketsListFn } from 'services/Ticket'; // keep your existing service import path

export function useDebounce<T>(value: T, delay: number = 500): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}

const TicketSearchDropdown: React.FC = () => {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  const debouncedSearch = useDebounce(search, 500);

  const { data: ticketsData, isLoading } = useQuery({
    queryKey: ['ticket-search', debouncedSearch],
    queryFn: () =>
      ticketsListFn({
        page: 1,
        limit: 50,
        search: debouncedSearch || undefined,
        status: '',
        priority: ''
      }),
    enabled: !!debouncedSearch && debouncedSearch.length > 0
  });

  const tickets = ticketsData?.data || [];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectTicket = (ticketId: string) => {
    setIsOpen(false);
    navigate(`/tickets/${ticketId}`);
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      open: 'bg-blue-100 text-blue-700',
      closed: 'bg-gray-100 text-gray-700',
      pending: 'bg-yellow-100 text-yellow-700',
      'in-progress': 'bg-purple-100 text-purple-700',
      resolved: 'bg-green-100 text-green-700'
    };
    return colors[status?.toLowerCase()] || 'bg-gray-100 text-gray-700';
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      high: 'text-red-600',
      medium: 'text-yellow-600',
      low: 'text-green-600'
    };
    return colors[priority?.toLowerCase()] || 'text-gray-600';
  };

  return (
    <div className="relative max-w-[420px]" ref={dropdownRef}>
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
        <input
          type="text"
          className="w-full pl-12 pr-12 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-gray-900 placeholder:text-gray-400"
          placeholder="Search tickets..."
          value={search}
          onChange={e => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => search && setIsOpen(true)}
        />
        {search && (
          <button
            onClick={() => {
              setSearch('');
              setIsOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-200 rounded-full transition-colors"
            type="button"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        )}
      </div>

      {isOpen && search && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg max-h-96 overflow-y-auto z-[60]">
          {isLoading ? (
            <div className="flex items-center justify-center py-8 px-4">
              <InlineLoader size="md" className="text-indigo-600 mr-2" />
              <span className="text-sm text-gray-600">Loading tickets...</span>
            </div>
          ) : tickets.length > 0 ? (
            <div className="py-2">
              {tickets.map((ticket: any) => (
                <div
                  key={ticket.id}
                  onClick={() => handleSelectTicket(ticket.id)}
                  className="px-4 py-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0 transition-colors"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-gray-900 text-sm">{ticket.ticket_number}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(ticket.status)}`}>
                      {ticket.status}
                    </span>
                  </div>
                  <div className="text-sm text-gray-800 mb-1 line-clamp-1">{ticket.subject}</div>
                  <div className="flex items-center gap-3 text-xs capitalize text-gray-500">
                    {ticket.customer_name && <span>{ticket.customer_name}</span>}
                    {ticket.sla_priority?.priority && (
                      <>
                        <span>•</span>
                        <span className={`font-medium ${getPriorityColor(ticket.sla_priority.priority)}`}>
                          {ticket.sla_priority.priority}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 px-4 text-center">
              <p className="text-sm text-gray-500">No tickets found</p>
              <p className="text-xs text-gray-400 mt-1">Try a different search term</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TicketSearchDropdown;
