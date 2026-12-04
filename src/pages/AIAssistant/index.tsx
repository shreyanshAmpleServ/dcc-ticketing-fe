import { AivaChatPanel } from 'components/AivaAssistant';

export default function AIAssistantPage() {
  return (
    <div className="h-[calc(100vh-5.5rem)] max-w-5xl mx-auto py-1">
      <AivaChatPanel variant="page" isOpen />
    </div>
  );
}
