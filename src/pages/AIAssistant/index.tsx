import { AivaChatPanel } from 'components/AivaAssistant';

export default function AIAssistantPage() {
  return (
    <div className="h-[calc(100vh-5.25rem)] w-full">
      <AivaChatPanel variant="page" isOpen />
    </div>
  );
}
