import { useQuery } from '@tanstack/react-query';
import { useFormik } from 'formik';
import { useEffect, useState } from 'react';
import { usersOptionFn } from 'services/users';
import CustomSearchAndSelect from './CustomSearchAndSelect';

interface AgentFilterProps {
  onChange: (agentId: string | number) => void;
  agentFilter: boolean;
}

export default function AgentFilter({ onChange, agentFilter }: AgentFilterProps) {
  const [searchAgent, setSearchAgent] = useState('');

  // 🔑 Dummy formik ONLY for CustomSearchAndSelect
  const formik = useFormik({
    initialValues: { agent_filter: '' },
    onSubmit: () => {}
  });

  // const { data: usersData, isLoading } = useQuery({
  //   queryKey: ['agents', searchAgent],
  //   queryFn: () => usersFn({ page: 1, limit: 1000, search: searchAgent })
  // });
  const { data: usersData, isLoading: isLoading } = useQuery({
    queryKey: ['agents-option'],
    queryFn: () => usersOptionFn({ page: 1, limit: 1000, search: searchAgent })
  });

  const agents =
    usersData?.data?.map((u: any) => ({
      value: u.id,
      label: `${u.first_name} ${u.last_name}`
    })) || [];

  useEffect(() => {
    if (agentFilter) {
      formik.resetForm();
    }
  }, [agentFilter]);
  return (
    <CustomSearchAndSelect
      name="agent_filter"
      placeholder="Search agent"
      options={agents}
      formik={formik} // ✅ REQUIRED
      disabled={isLoading}
      onSearch={(query: string) => {
        setSearchAgent(query); // 🔍 SEARCH ONLY
      }}
      isClearable
      onChange={(id: any) => {
        onChange(id); // ✅ SELECTED AGENT ID PASSED UP
      }}
    />
  );
}
