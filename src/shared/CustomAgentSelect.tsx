import { Autocomplete, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { usersOptionFn } from 'services/users';

interface AgentOption {
  value: number;
  label: string;
  email: string;
}

interface AgentFilterProps {
  onChange: (agentId: string | number) => void;
  agentFilter: boolean;
}

export default function AgentFilter({ onChange, agentFilter }: AgentFilterProps) {
  const [searchAgent, setSearchAgent] = useState('');
  const [selectedAgent, setSelectedAgent] = useState<AgentOption | null>(null);

  const { data: usersData, isLoading } = useQuery({
    queryKey: ['agents-option', searchAgent],
    queryFn: () => usersOptionFn({ page: 1, limit: 1000, search: searchAgent })
  });

  const agents: AgentOption[] =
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

  return (
    <Autocomplete<AgentOption, false, false, false>
      options={agents}
      loading={isLoading}
      className="w-full !py-0 -pt-1"
      value={selectedAgent}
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
      renderOption={(props, option) => (
        <li {...props} key={option.value}>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-slate-800 truncate">{option.label}</span>
            {option.email && (
              <span className="text-[11px] text-slate-500 truncate">{option.email}</span>
            )}
          </div>
        </li>
      )}
      onChange={(_, newValue) => {
        setSelectedAgent(newValue);
        onChange(newValue ? newValue.value : '');
      }}
      onInputChange={(_, inputValue, reason) => {
        if (reason === 'input' || reason === 'clear') {
          setSearchAgent(inputValue);
        }
      }}
      renderInput={params => (
        <TextField {...params} placeholder="Agent / Email" size="small" />
      )}
    />
  );
}
