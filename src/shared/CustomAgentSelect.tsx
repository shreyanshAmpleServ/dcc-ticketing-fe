import { Autocomplete, AutocompleteRenderOptionState, Popper, PopperProps, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { usersOptionFn } from 'services/users';

export interface PersonFilterOption {
  value: number;
  label: string;
  email: string;
}

const getInitials = (label: string): string => {
  const parts = (label || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const WideFilterPopper = (props: PopperProps) => {
  const rawWidth = props.style?.width;
  const anchorWidth = typeof rawWidth === 'number' ? rawWidth : parseFloat(String(rawWidth || 0)) || 0;
  return (
    <Popper
      {...props}
      placement="bottom-start"
      modifiers={[
        ...(props.modifiers || []),
        {
          name: 'preventOverflow',
          options: { padding: 12 }
        }
      ]}
      style={{
        ...props.style,
        width: Math.max(anchorWidth, 300),
        maxWidth: 'calc(100vw - 24px)',
        zIndex: 1400
      }}
    />
  );
};

export const renderPersonFilterOption = (
  props: React.HTMLAttributes<HTMLLIElement>,
  option: PersonFilterOption,
  state: AutocompleteRenderOptionState,
  variant: 'agent' | 'customer' = 'agent'
) => {
  const { key, ...optionProps } = props as React.HTMLAttributes<HTMLLIElement> & { key?: React.Key };
  const isSelected = Boolean(state?.selected);
  const avatarClass = isSelected
    ? variant === 'agent'
      ? 'bg-indigo-600 text-white'
      : 'bg-sky-600 text-white'
    : variant === 'agent'
      ? 'ticket-filter-avatar-agent'
      : 'ticket-filter-avatar-customer';

  return (
    <li {...optionProps} key={key ?? option.value}>
      <div className="flex items-center gap-2.5 w-full min-w-0">
        <span
          className={`h-7 w-7 rounded-full shrink-0 inline-flex items-center justify-center text-[11px] font-semibold tracking-tight ${avatarClass}`}
        >
          {getInitials(option.label)}
        </span>
        <div className="flex flex-col flex-1 min-w-0">
          <span
            title={option.label}
            className="text-[12.5px] font-medium text-slate-800 leading-tight truncate"
          >
            {option.label}
          </span>
          {option.email && (
            <span
              title={option.email}
              className="text-[11px] text-slate-500 leading-tight truncate mt-0.5"
            >
              {option.email}
            </span>
          )}
        </div>
        {isSelected && (
          <Check
            size={14}
            className={`shrink-0 ${variant === 'agent' ? 'text-indigo-600' : 'text-sky-600'}`}
          />
        )}
      </div>
    </li>
  );
};

interface AgentFilterProps {
  onChange: (agentId: string | number, agentLabel?: string) => void;
  agentFilter: boolean;
  resetKey?: number;
  placeholder?: string;
  className?: string;
}

export default function AgentFilter({
  onChange,
  agentFilter,
  resetKey,
  placeholder = 'Agent / Email',
  className = ''
}: AgentFilterProps) {
  const [searchAgent, setSearchAgent] = useState('');
  const [selectedAgent, setSelectedAgent] = useState<PersonFilterOption | null>(null);

  const { data: usersData, isLoading } = useQuery({
    queryKey: ['agents-option', searchAgent],
    queryFn: () => usersOptionFn({ page: 1, limit: 1000, search: searchAgent })
  });

  const agents: PersonFilterOption[] =
    usersData?.data?.map((u: any) => ({
      value: u.id,
      label: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email || 'Unnamed',
      email: u.email || ''
    })) || [];

  useEffect(() => {
    if (agentFilter) {
      setSelectedAgent(null);
      setSearchAgent('');
    }
  }, [agentFilter]);

  useEffect(() => {
    if (resetKey !== undefined) {
      setSelectedAgent(null);
      setSearchAgent('');
    }
  }, [resetKey]);

  return (
    <Autocomplete<PersonFilterOption, false, false, false>
      options={agents}
      loading={isLoading}
      loadingText="Loading agents..."
      noOptionsText="No agents found"
      className={`w-full ticket-filter-autocomplete ${className}`}
      value={selectedAgent}
      slots={{ popper: WideFilterPopper }}
      slotProps={{
        paper: { className: 'ticket-filter-paper', elevation: 0 },
        listbox: { className: 'ticket-filter-listbox' }
      }}
      getOptionLabel={option => option?.label || ''}
      isOptionEqualToValue={(opt, val) => opt.value === val.value}
      filterOptions={(options, state) => {
        const q = state.inputValue.trim().toLowerCase();
        if (!q) return options;
        return options.filter(
          opt =>
            (opt.label || '').toLowerCase().includes(q) ||
            (opt.email || '').toLowerCase().includes(q)
        );
      }}
      renderOption={(props, option, state) => renderPersonFilterOption(props, option, state, 'agent')}
      onChange={(_, newValue) => {
        setSelectedAgent(newValue);
        onChange(newValue ? newValue.value : '', newValue ? newValue.label : '');
      }}
      onInputChange={(_, inputValue, reason) => {
        if (reason === 'input' || reason === 'clear') {
          setSearchAgent(inputValue);
        }
      }}
      sx={{
        '& .MuiOutlinedInput-root': {
          height: '40px',
          borderRadius: '10px',
          fontSize: '13px',
          fontFamily: 'inherit',
          backgroundColor: 'transparent',
          paddingTop: '0px !important',
          paddingBottom: '0px !important',
          paddingLeft: '8px !important',
          paddingRight: selectedAgent ? '52px !important' : '28px !important',
          '& fieldset': {
            borderColor: '#e2e8f0'
          },
          '&:hover fieldset': {
            borderColor: '#cbd5e1'
          },
          '&.Mui-focused fieldset': {
            borderColor: '#6366f1',
            borderWidth: '1.5px'
          }
        },
        '& .MuiOutlinedInput-input': {
          padding: '0 2px !important',
          fontSize: '13px',
          fontFamily: 'inherit',
          color: '#334155',
          '&::placeholder': {
            fontFamily: 'inherit',
            color: '#334155',
            opacity: 1
          }
        }
      }}
      renderInput={params => (
        <TextField {...params} placeholder={placeholder} size="small" />
      )}
    />
  );
}
