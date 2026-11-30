import { IconButton } from '@mui/joy';
import { Edit } from 'lucide-react';
import ManageTickets from 'pages/Ticket/ManageTickets';
import React, { useState } from 'react';
import { Ticket } from 'types/index';

interface EditModalProps {
  ticket: Ticket;
  size?: number;
}

export const EditTicketButton: React.FC<EditModalProps> = ({ ticket, size = 20 }) => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Ticket | null>(null);

  return (
    <div className="d-flex justify-content-end">
      <IconButton
        // size="sm"
        variant="outlined"
        color="primary"
        sx={{
          //   minWidth: '32px',
          //   height: '32px',
          padding: '8px !important',
          borderRadius: '6px',
          backgroundColor: 'transparent',
          border: '1px solid #e1e5e9',
          color: '#007bff',
          borderColor: '#007bff',
          transition: 'all 0.2s ease-in-out',
          '&:hover': {
            backgroundColor: '#f8f9fa',
            borderColor: '#007bff',
            color: '#007bff',
            boxShadow: '0 2px 4px rgba(0, 123, 255, 0.1)'
          },
          '&:active': {
            transform: 'scale(0.95)'
          },
          '&:focus': {
            outline: 'none',
            boxShadow: '0 0 0 2px rgba(0, 123, 255, 0.25)'
          }
        }}
        onClick={e => {
          e.stopPropagation();
          setSelected(ticket);
          setOpen(true);
        }}
        aria-label="Edit ticket"
      >
        <Edit size={size || 10} />
      </IconButton>
      <ManageTickets open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />
    </div>
  );
};
