import { Avatar } from '@mui/joy';
import Button from '@mui/material/Button';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, X, AlertTriangle } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { addCcToTicket } from 'services/CCTicket';
import { usersFn } from 'services/users';

interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role?: string;
  avatar?: string;
}

interface AllocateCCUserProps {
  ticket: any;
}

const AllocateCCUser: React.FC<AllocateCCUserProps> = ({ ticket }) => {
  const queryClient = useQueryClient();
  const client = useQueryClient();

  const canAllocate = ticket?.status !== 'Closed' && ticket?.status !== 'Merged';

  // Track initial CC user IDs
  let initialCCUserIds = useRef<number[]>(ticket?.cc_of_ticket?.map((cc: any) => cc.id) || []);
  const [ccMode, setCcMode] = useState<'select' | 'email'>('select');
  const [otherEmails, setOtherEmails] = useState('');

  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [removedUserIds, setRemovedUserIds] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAllocateModal, setShowAllocateModal] = useState(false);

  // Confirmation modal states
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [userToRemove, setUserToRemove] = useState<{
    ccId: number | string;
    userId: number | string;
    name: string | '';
  } | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  console.log('User to remove : ', userToRemove);
  // Fetch users
  const { data: usersData } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersFn({ page: 1, limit: 1000 })
  });
  const agents: User[] = usersData?.data || [];

  // Selected users details
  const selectedUsers = agents.filter(agent => selectedUserIds.includes(agent.id));

  // Existing CC users
  const existingCC = ticket?.cc_of_ticket || [];

  // Available to add dropdown
  const existingCCUserIds = existingCC.map((cc: any) => cc.user_id);
  const availableAgents = agents.filter(agent => !existingCCUserIds.includes(agent.id));

  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSelectedUserIds(ticket?.cc_of_ticket?.map((val: any) => val?.id) || []);
  }, [ticket]);

  // Filter agents by search (full name, email, role)
  const filteredAgents = availableAgents.filter(agent => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const fullName = `${agent.first_name || ''} ${agent.last_name || ''}`.toLowerCase();
    return (
      fullName.includes(q) ||
      agent.email?.toLowerCase().includes(q) ||
      agent.role?.toLowerCase().includes(q)
    );
  });

  const toggleUserSelection = (userId: number) => {
    setSelectedUserIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleRemoveUser = (userId: number) => {
    // If was originally CC, mark for deletion
    if (initialCCUserIds.current.includes(userId)) {
      setRemovedUserIds(prev => Array.from(new Set([...prev, userId])));
    }
    // Remove from selected lists
    setSelectedUserIds(prev => prev.filter(id => id !== userId));
  };

  // Modified: Show confirmation modal instead of directly removing
  const handleRemoveCCUser = (ccId: number | string) => {
    const ccUser = existingCC.find((cc: any) => cc.id === ccId || cc.other_emails === ccId);
    console.log('hand Remove : ', ccId, ccUser);
    if (ccUser) {
      setUserToRemove({
        ccId,
        userId: ccId,
        name: typeof ccId === 'string' ? '' : `${ccUser.first_name} ${ccUser.last_name}`
      });
      setShowConfirmModal(true);
    }
  };

  // New: Confirm and remove CC user with API call
  const confirmRemoveCCUser = async () => {
    if (!userToRemove) return;
    // console.log('userToRemove:', userToRemove);
    setIsRemoving(true);
    try {
      // const externalEmails =
      //   ccMode === 'email'
      //     ? otherEmails
      //         .split(',')
      //         .map(e => e.trim())
      //         .filter(e => e.length > 0)
      //     : [];

      // API call with only ticket_id and delete_user_ids
      await addCcToTicket({
        ticket_id: ticket.id,
        add_user_id: null,
        delete_user_ids: [userToRemove.userId],
        other_emails: null
      });

      // Refresh ticket details
      client.refetchQueries({ queryKey: ['tickets-details'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-details', ticket.id] });

      // Close confirmation modal
      setShowConfirmModal(false);
      setUserToRemove(null);
    } catch (error) {
      console.error('Error removing CC user:', error);
    } finally {
      setIsRemoving(false);
    }
  };
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const externalEmails =
      ccMode === 'email'
        ? otherEmails
            .split(',')
            .map(e => e.trim())
            .filter(e => e.length > 0)
        : [];

    if (selectedUserIds.length === 0 && removedUserIds.length === 0 && externalEmails.length === 0) return;

    setIsLoading(true);

    try {
      await addCcToTicket({
        ticket_id: ticket.id,
        add_user_id: ccMode === 'select' ? selectedUserIds : [],
        delete_user_ids: removedUserIds,
        other_emails: externalEmails
      });

      client.refetchQueries({ queryKey: ['tickets-details'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-details', ticket.id] });

      setSelectedUserIds([]);
      setRemovedUserIds([]);
      setOtherEmails('');
      setShowAllocateModal(false);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };
  const emailList =
    otherEmails
      ?.split(',')
      .map(e => e.trim())
      .filter(e => e.length > 0) || [];
  // const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
  //   e.preventDefault();
  //   if (selectedUserIds.length === 0 && removedUserIds.length === 0) return;

  //   setIsLoading(true);
  //   try {
  //     await addCcToTicket({
  //       ticket_id: ticket.id,
  //       add_user_id: selectedUserIds,
  //       delete_user_ids: removedUserIds
  //     });
  //     client.refetchQueries({ queryKey: ['tickets-details'] });

  //     queryClient.invalidateQueries({ queryKey: ['tickets-details', ticket.id] });
  //     setSelectedUserIds([]);
  //     setRemovedUserIds([]);
  //     setShowAllocateModal(false);
  //   } catch (error) {
  //     //console.log(error);
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };

  return (
    <>
      {/* CC user Info */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">CC Recipients</h3>
          <button
            type="button"
            onClick={() => setShowAllocateModal(true)}
            disabled={!canAllocate}
            className={`flex items-center justify-center h-7 w-7 rounded-lg transition-colors ${
              canAllocate
                ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
                : 'bg-slate-50 text-slate-400 cursor-not-allowed border border-slate-200'
            }`}
            title="Add CC Recipient"
          >
            <UserPlus className="h-3.5 w-3.5" />
          </button>
        </div>
        {existingCC.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {existingCC.map((cc: any, idx: number) => (
              <div
                key={cc.id || cc.other_emails || idx}
                className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200/80 transition-colors group"
              >
                {cc.id ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar
                      alt={`${cc.first_name} ${cc.last_name}`}
                      src={cc.avatar}
                      size="sm"
                      sx={{ '--Avatar-size': '28px', fontSize: '11px' }}
                    >
                      {!cc.avatar && cc.first_name?.[0]?.toUpperCase()}
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold text-slate-900 truncate">{`${cc.first_name} ${cc.last_name}`}</span>
                      {cc.email && <span className="text-[11px] text-slate-500 truncate">{cc.email}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar
                      alt={cc.other_emails || 'CC'}
                      src={cc.avatar}
                      size="sm"
                      sx={{ '--Avatar-size': '28px', fontSize: '11px' }}
                    >
                      {cc.other_emails?.[0]?.toUpperCase()}
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                      {cc.other_emails && <span className="text-xs text-slate-700 font-medium truncate">{cc.other_emails}</span>}
                    </div>
                  </div>
                )}
                {canAllocate && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCCUser(cc.id ? cc.id : cc.other_emails)}
                    className="opacity-70 sm:opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-all shrink-0"
                    title="Remove CC Recipient"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center text-xs text-slate-400 py-3">No CC recipients added</div>
        )}
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && userToRemove && (
        <div className="fixed top-0 inset-0 bg-black bg-opacity-50 flex items-center justify-center !mt-0 z-[70] p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            {/* Confirmation Header */}
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                </div>
                <h2 className="text-xl font-semibold text-gray-900">Remove CC User</h2>
              </div>
            </div>

            {/* Confirmation Body */}
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600">
                Are you sure you want to remove{' '}
                <span className="font-semibold text-gray-900">{userToRemove.name || userToRemove.ccId}</span> from CC?
              </p>
              <p className="text-xs text-gray-500 mt-2">
                This user will no longer receive email notifications for this ticket.
              </p>
            </div>

            {/* Confirmation Footer */}
            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmModal(false);
                  setUserToRemove(null);
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-400 transition-colors"
                disabled={isRemoving}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRemoveCCUser}
                className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
                disabled={isRemoving}
              >
                {isRemoving ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <span>Removing...</span>
                  </>
                ) : (
                  <span>Yes, Remove</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add CC Users Modal (unchanged) */}
      {showAllocateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center !mt-0 z-[70] p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900">Add CC Users for Email</h2>
                <Button
                  onClick={() => {
                    setShowAllocateModal(false);
                    setSelectedUserIds([]);
                    setRemovedUserIds([]);
                  }}
                  className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
                  disabled={isLoading}
                >
                  <X className="h-5 w-5 text-gray-500" />
                </Button>
              </div>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4 min-h-[60vh] max-h-[90vh]">
                {/* Dropdown */}
                {/* <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Users for cc</label>
                  <div className="relative min-h-[20vh]" ref={dropdownRef}>
                    <button
                      type="button"
                      onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                      disabled={isLoading}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white hover:bg-gray-50 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed flex items-center justify-between"
                    >
                      <span className="text-gray-500">Select a user to add...</span>
                      <svg
                        className={`w-5 h-5 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {isDropdownOpen && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
                   
                        <div className="p-2 border-b border-gray-200 sticky top-0 bg-white">
                          <div className="relative">
                            <svg
                              className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                              />
                            </svg>
                            <input
                              type="text"
                              placeholder="Search users..."
                              value={searchQuery}
                              onChange={e => setSearchQuery(e.target.value)}
                              className="w-full pl-10 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              onClick={e => e.stopPropagation()}
                            />
                          </div>
                        </div>

                  
                        <div className="overflow-y-auto max-h-64 z-50">
                          {filteredAgents.length > 0 ? (
                            filteredAgents.map(agent => (
                              <button
                                key={agent.id}
                                type="button"
                                onClick={() => {
                                  handleAddUser(agent.id);
                                  setSearchQuery('');
                                }}
                                className="w-full px-4 py-3 hover:bg-blue-50 transition-colors flex items-center gap-3 text-left group"
                              >
                                <Avatar
                                  alt={`${agent.first_name} ${agent.last_name}`}
                                  src={agent.avatar}
                                  size="sm"
                                  sx={{ '--Avatar-size': '36px' }}
                                >
                                  {!agent.avatar && agent.first_name?.[0]?.toUpperCase()}
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-medium text-gray-900 truncate">
                                    {agent.first_name} {agent.last_name}
                                  </div>
                                  {agent.email && <div className="text-xs text-gray-500 truncate">{agent.email}</div>}
                                  {agent.role && <div className="text-xs text-blue-600 mt-0.5">{agent.role}</div>}
                                </div>
                                <svg
                                  className="w-5 h-5 text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M12 4v16m8-8H4"
                                  />
                                </svg>
                              </button>
                            ))
                          ) : (
                            <div className="px-4 py-8 text-center text-sm text-gray-500">
                              {searchQuery ? 'No users found matching your search' : 'No available users'}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div> */}
                {/* <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4"> */}
                {/* Mode Toggle */}
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setCcMode('select')}
                    className={`px-4 py-1 text-sm rounded-lg border ${
                      ccMode === 'select'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Select User
                  </button>

                  <button
                    type="button"
                    onClick={() => setCcMode('email')}
                    className={`px-4 py-1 text-sm rounded-lg border ${
                      ccMode === 'email'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Enter Email
                  </button>
                </div>

                {/* Select User Mode - Multi-select with Search & Checkboxes */}
                {ccMode === 'select' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-sm font-medium text-gray-700">
                        Select Users for CC
                        {selectedUsers.length > 0 && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
                            {selectedUsers.length} selected
                          </span>
                        )}
                      </label>
                      {selectedUsers.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedUserIds([])}
                          className="text-xs font-medium text-red-600 hover:text-red-700 transition-colors"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    {/* Selected Users Chips */}
                    {selectedUsers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg max-h-28 overflow-y-auto">
                        {selectedUsers.map(user => (
                          <span
                            key={user.id}
                            className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200"
                          >
                            <span className="h-4 w-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">
                              {user.first_name?.[0]?.toUpperCase() || '?'}
                            </span>
                            <span className="truncate max-w-[140px]">
                              {user.first_name} {user.last_name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveUser(user.id)}
                              className="text-blue-500 hover:text-blue-800 rounded-full p-0.5 transition-colors"
                              aria-label={`Remove ${user.first_name} ${user.last_name}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Search Input */}
                    <div className="relative">
                      <svg
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                        />
                      </svg>
                      <input
                        type="text"
                        placeholder="Search users by name, email, or role..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        autoFocus
                        className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          aria-label="Clear search"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Multi-select User List */}
                    <div className="border border-gray-200 rounded-lg overflow-y-auto max-h-60 divide-y divide-gray-100 bg-white">
                      {filteredAgents.length > 0 ? (
                        filteredAgents.map(agent => {
                          const isSelected = selectedUserIds.includes(agent.id);
                          return (
                            <button
                              key={agent.id}
                              type="button"
                              onClick={() => toggleUserSelection(agent.id)}
                              className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                                isSelected ? 'bg-blue-50/70 hover:bg-blue-50' : 'hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                readOnly
                                tabIndex={-1}
                                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 pointer-events-none shrink-0"
                              />
                              <Avatar
                                alt={`${agent.first_name} ${agent.last_name}`}
                                src={agent.avatar}
                                size="sm"
                                sx={{ '--Avatar-size': '34px' }}
                              >
                                {!agent.avatar && agent.first_name?.[0]?.toUpperCase()}
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-gray-900 truncate">
                                  {agent.first_name} {agent.last_name}
                                </div>
                                {agent.email && <div className="text-xs text-gray-500 truncate">{agent.email}</div>}
                              </div>
                              {agent.role && (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                                  {agent.role}
                                </span>
                              )}
                            </button>
                          );
                        })
                      ) : (
                        <div className="px-4 py-8 text-center text-sm text-gray-500">
                          {searchQuery ? `No users found matching "${searchQuery}"` : 'No available users'}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Enter Email Mode */}
                {ccMode === 'email' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Enter Email Address</label>

                    <input
                      type="text"
                      placeholder="abc@gmail.com, xyz@yahoo.com"
                      value={otherEmails}
                      onChange={e => setOtherEmails(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />

                    <p className="text-xs text-gray-500 mt-1">Add multiple emails separated by comma</p>
                  </div>
                )}
                {/* </div> */}
                {/* Selected Users */}
                {selectedUsers.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Selected Users ({selectedUsers.length})
                    </label>
                    <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-3 bg-gray-50">
                      {selectedUsers.map(user => (
                        <div
                          key={user.id}
                          className="flex items-center justify-between gap-3 p-2.5 bg-white rounded-lg border border-gray-200 group hover:border-blue-300 hover:shadow-sm transition-all"
                        >
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <Avatar
                              alt={`${user.first_name} ${user.last_name}`}
                              src={user.avatar}
                              size="sm"
                              sx={{ '--Avatar-size': '32px' }}
                            >
                              {!user.avatar && user.first_name?.[0]?.toUpperCase()}
                            </Avatar>
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="text-sm font-medium text-gray-900 truncate">
                                {user.first_name} {user.last_name}
                              </span>
                              {user.email && <span className="text-xs text-gray-500 truncate">{user.email}</span>}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveUser(user.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all flex-shrink-0"
                            title="Remove"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAllocateModal(false);
                    setSelectedUserIds([]);
                    setRemovedUserIds([]);
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-400 transition-colors"
                  disabled={isLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
                  disabled={
                    (selectedUserIds.length === 0 && removedUserIds.length === 0 && emailList.length === 0) || isLoading
                  }
                >
                  {isLoading ? (
                    <>
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>
                      Save ({selectedUserIds.length + emailList.length} add, {removedUserIds.length} remove)
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default AllocateCCUser;

// import { Avatar } from '@mui/joy';
// import Button from '@mui/material/Button';
// import { useQuery, useQueryClient } from '@tanstack/react-query';
// import { UserPlus, X } from 'lucide-react';
// import React, { useEffect, useRef, useState } from 'react';
// import { addCcToTicket } from 'services/CCTicket';
// import { usersFn } from 'services/users';

// interface User {
//   id: number;
//   first_name: string;
//   last_name: string;
//   email: string;
//   role?: string;
//   avatar?: string;
// }

// interface AllocateCCUserProps {
//   ticket: any;
// }

// const AllocateCCUser: React.FC<AllocateCCUserProps> = ({ ticket }) => {
//   const queryClient = useQueryClient();
//   const client = useQueryClient();

//   const canAllocate = ticket?.status !== 'Closed' && ticket?.status !== 'Merged';

//   // Track initial CC user IDs
//   let initialCCUserIds = useRef<number[]>(ticket?.cc_of_ticket?.map((cc: any) => cc.id) || []);

//   const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
//   const [removedUserIds, setRemovedUserIds] = useState<number[]>([]);
//   const [isLoading, setIsLoading] = useState(false);
//   const [showAllocateModal, setShowAllocateModal] = useState(false);

//   // Fetch users
//   const { data: usersData } = useQuery({
//     queryKey: ['users'],
//     queryFn: () => usersFn({ page: 1, limit: 1000 })
//   });
//   const agents: User[] = usersData?.data || [];

//   // Selected users details
//   const selectedUsers = agents.filter(agent => selectedUserIds.includes(agent.id));

//   // Existing CC users
//   const existingCC = ticket?.cc_of_ticket || [];

//   // Available to add dropdown
//   const existingCCUserIds = existingCC.map((cc: any) => cc.user_id);
//   const availableAgents = agents.filter(agent => !existingCCUserIds.includes(agent.id));

//   const [isDropdownOpen, setIsDropdownOpen] = useState(false);
//   const [searchQuery, setSearchQuery] = useState('');
//   const dropdownRef = useRef<HTMLDivElement>(null);

//   // Close dropdown when clicking outside
//   useEffect(() => {
//     const handleClickOutside = (event: MouseEvent) => {
//       if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
//         setIsDropdownOpen(false);
//       }
//     };
//     document.addEventListener('mousedown', handleClickOutside);
//     return () => document.removeEventListener('mousedown', handleClickOutside);
//   }, []);
//   useEffect(() => {
//     setSelectedUserIds(ticket?.cc_of_ticket?.map((val: any) => val?.id) || []);
//   }, [ticket]);

//   // Filter agents by search + not already selected
//   const filteredAgents = availableAgents
//     .filter(agent => !selectedUserIds.includes(agent.id))
//     .filter(agent => {
//       const q = searchQuery.toLowerCase();
//       return (
//         agent.first_name.toLowerCase().includes(q) ||
//         agent.last_name.toLowerCase().includes(q) ||
//         agent.email?.toLowerCase().includes(q)
//       );
//     });

//   const handleAddUser = (userId: number) => {
//     if (!selectedUserIds.includes(userId)) {
//       setSelectedUserIds(prev => [...prev, userId]);
//     }
//   };

//   const handleRemoveUser = (userId: number) => {
//     // If was originally CC, mark for deletion
//     if (initialCCUserIds.current.includes(userId)) {
//       setRemovedUserIds(prev => Array.from(new Set([...prev, userId])));
//     }
//     // Remove from selected lists
//     setSelectedUserIds(prev => prev.filter(id => id !== userId));
//   };

//   const handleRemoveCCUser = (_: number, userId: number) => {
//     // Mark original CC for deletion
//     if (initialCCUserIds.current.includes(userId)) {
//       setRemovedUserIds(prev => Array.from(new Set([...prev, userId])));
//     }
//   };

//   const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
//     e.preventDefault();
//     if (selectedUserIds.length === 0 && removedUserIds.length === 0) return;

//     setIsLoading(true);
//     try {
//       await addCcToTicket({
//         ticket_id: ticket.id,
//         add_user_id: selectedUserIds,
//         delete_user_ids: removedUserIds
//       });
//       client.refetchQueries({ queryKey: ['tickets-details'] });

//       queryClient.invalidateQueries({ queryKey: ['tickets-details', ticket.id] });
//       setSelectedUserIds([]);
//       setRemovedUserIds([]);
//       setShowAllocateModal(false);
//     } catch (error) {
//       //console.log(error);
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   return (
//     <>
//       {/* CC user Info */}
//       <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
//         <div className="flex justify-between items-center mb-4">
//           <h3 className="text-lg font-semibold text-gray-900">CC User For Email</h3>
//           <button
//             onClick={() => setShowAllocateModal(true)}
//             disabled={!canAllocate}
//             className={`flex items-center justify-center h-8 w-8 rounded-lg transition-colors ${
//               canAllocate
//                 ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
//                 : 'bg-gray-50 text-gray-400 cursor-not-allowed border border-gray-200'
//             }`}
//             title="Add CC User"
//           >
//             <UserPlus className="h-4 w-4" />
//           </button>
//         </div>
//         {existingCC.length > 0 ? (
//           <div className="flex flex-col gap-2">
//             {existingCC.map((cc: any) => (
//               <div
//                 key={cc.id}
//                 className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-gray-50 group"
//               >
//                 <div className="flex items-center gap-2">
//                   <Avatar
//                     alt={`${cc.first_name} ${cc.last_name}`}
//                     src={cc.avatar}
//                     size="sm"
//                     sx={{ '--Avatar-size': '32px' }}
//                   >
//                     {!cc.avatar && cc.first_name?.[0]?.toUpperCase()}
//                   </Avatar>
//                   <div className="flex flex-col">
//                     <span className="text-sm font-medium text-gray-900">{`${cc.first_name} ${cc.last_name}`}</span>
//                     {cc.email && <span className="text-xs text-gray-500">{cc.email}</span>}
//                   </div>
//                 </div>
//                 {canAllocate && (
//                   <button
//                     onClick={() => handleRemoveCCUser(cc.id, cc.user_id)}
//                     className="opacity-0 group-hover:opacity-100 p-1 text-red-500 hover:bg-red-50 rounded transition-all"
//                     title="Remove CC User"
//                   >
//                     <X className="h-4 w-4" />
//                   </button>
//                 )}
//               </div>
//             ))}
//           </div>
//         ) : (
//           <div className="text-center text-sm text-gray-500 py-4">No CC Users Found</div>
//         )}
//       </div>

//       {/* Modal */}
//       {showAllocateModal && (
//         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
//           <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
//             {/* Modal Header */}
//             <div className="px-6 py-4 border-b border-gray-200">
//               <div className="flex items-center justify-between">
//                 <h2 className="text-xl font-semibold text-gray-900">Add CC Users for Email</h2>
//                 <Button
//                   onClick={() => {
//                     setShowAllocateModal(false);
//                     setSelectedUserIds([]);
//                     setRemovedUserIds([]);
//                   }}
//                   className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
//                   disabled={isLoading}
//                 >
//                   <X className="h-5 w-5 text-gray-500" />
//                 </Button>
//               </div>
//             </div>

//             {/* Modal Body */}
//             <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
//               <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
//                 {/* Dropdown */}
//                 <div>
//                   <label className="block text-sm font-medium text-gray-700 mb-2">Select Users for cc</label>
//                   <div className="relative min-h-[20vh]" ref={dropdownRef}>
//                     <button
//                       type="button"
//                       onClick={() => setIsDropdownOpen(!isDropdownOpen)}
//                       disabled={isLoading}
//                       className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white hover:bg-gray-50 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed flex items-center justify-between"
//                     >
//                       <span className="text-gray-500">Select a user to add...</span>
//                       <svg
//                         className={`w-5 h-5 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}
//                         fill="none"
//                         stroke="currentColor"
//                         viewBox="0 0 24 24"
//                       >
//                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
//                       </svg>
//                     </button>

//                     {isDropdownOpen && (
//                       <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
//                         {/* Search Input */}
//                         <div className="p-2 border-b border-gray-200 sticky top-0 bg-white">
//                           <div className="relative">
//                             <svg
//                               className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400"
//                               fill="none"
//                               stroke="currentColor"
//                               viewBox="0 0 24 24"
//                             >
//                               <path
//                                 strokeLinecap="round"
//                                 strokeLinejoin="round"
//                                 strokeWidth={2}
//                                 d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
//                               />
//                             </svg>
//                             <input
//                               type="text"
//                               placeholder="Search users..."
//                               value={searchQuery}
//                               onChange={e => setSearchQuery(e.target.value)}
//                               className="w-full pl-10 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                               onClick={e => e.stopPropagation()}
//                             />
//                           </div>
//                         </div>

//                         {/* Options List */}
//                         <div className="overflow-y-auto max-h-64">
//                           {filteredAgents.length > 0 ? (
//                             filteredAgents.map(agent => (
//                               <button
//                                 key={agent.id}
//                                 type="button"
//                                 onClick={() => {
//                                   handleAddUser(agent.id);
//                                   setSearchQuery('');
//                                 }}
//                                 className="w-full px-4 py-3 hover:bg-blue-50 transition-colors flex items-center gap-3 text-left group"
//                               >
//                                 <Avatar
//                                   alt={`${agent.first_name} ${agent.last_name}`}
//                                   src={agent.avatar}
//                                   size="sm"
//                                   sx={{ '--Avatar-size': '36px' }}
//                                 >
//                                   {!agent.avatar && agent.first_name?.[0]?.toUpperCase()}
//                                 </Avatar>
//                                 <div className="flex-1 min-w-0">
//                                   <div className="text-sm font-medium text-gray-900 truncate">
//                                     {agent.first_name} {agent.last_name}
//                                   </div>
//                                   {agent.email && <div className="text-xs text-gray-500 truncate">{agent.email}</div>}
//                                   {agent.role && <div className="text-xs text-blue-600 mt-0.5">{agent.role}</div>}
//                                 </div>
//                                 <svg
//                                   className="w-5 h-5 text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity"
//                                   fill="none"
//                                   stroke="currentColor"
//                                   viewBox="0 0 24 24"
//                                 >
//                                   <path
//                                     strokeLinecap="round"
//                                     strokeLinejoin="round"
//                                     strokeWidth={2}
//                                     d="M12 4v16m8-8H4"
//                                   />
//                                 </svg>
//                               </button>
//                             ))
//                           ) : (
//                             <div className="px-4 py-8 text-center text-sm text-gray-500">
//                               {searchQuery ? 'No users found matching your search' : 'No available users'}
//                             </div>
//                           )}
//                         </div>
//                       </div>
//                     )}
//                   </div>
//                 </div>

//                 {/* Selected Users */}
//                 {selectedUsers.length > 0 && (
//                   <div>
//                     <label className="block text-sm font-medium text-gray-700 mb-2">
//                       Selected Users ({selectedUsers.length})
//                     </label>
//                     <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-3 bg-gray-50">
//                       {selectedUsers.map(user => (
//                         <div
//                           key={user.id}
//                           className="flex items-center justify-between gap-3 p-2.5 bg-white rounded-lg border border-gray-200 group hover:border-blue-300 hover:shadow-sm transition-all"
//                         >
//                           <div className="flex items-center gap-2.5 flex-1 min-w-0">
//                             <Avatar
//                               alt={`${user.first_name} ${user.last_name}`}
//                               src={user.avatar}
//                               size="sm"
//                               sx={{ '--Avatar-size': '32px' }}
//                             >
//                               {!user.avatar && user.first_name?.[0]?.toUpperCase()}
//                             </Avatar>
//                             <div className="flex flex-col min-w-0 flex-1">
//                               <span className="text-sm font-medium text-gray-900 truncate">
//                                 {user.first_name} {user.last_name}
//                               </span>
//                               {user.email && <span className="text-xs text-gray-500 truncate">{user.email}</span>}
//                             </div>
//                           </div>
//                           <button
//                             type="button"
//                             onClick={() => handleRemoveUser(user.id)}
//                             className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all flex-shrink-0"
//                             title="Remove"
//                           >
//                             <X className="h-4 w-4" />
//                           </button>
//                         </div>
//                       ))}
//                     </div>
//                   </div>
//                 )}
//               </div>

//               {/* Modal Footer */}
//               <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3">
//                 <button
//                   type="button"
//                   onClick={() => {
//                     setShowAllocateModal(false);
//                     setSelectedUserIds([]);
//                     setRemovedUserIds([]);
//                     setSearchQuery('');
//                     setIsDropdownOpen(false);
//                   }}
//                   className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-400 transition-colors"
//                   disabled={isLoading}
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   type="submit"
//                   className="px-5 py-2 text-sm font-medium bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
//                   disabled={(selectedUserIds.length === 0 && removedUserIds.length === 0) || isLoading}
//                 >
//                   {isLoading ? (
//                     <>
//                       <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
//                         <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
//                         <path
//                           className="opacity-75"
//                           fill="currentColor"
//                           d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
//                         />
//                       </svg>
//                       <span>Saving...</span>
//                     </>
//                   ) : (
//                     <span>
//                       Save ({selectedUserIds.length} add, {removedUserIds.length} remove)
//                     </span>
//                   )}
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}
//     </>
//   );
// };

// export default AllocateCCUser;
