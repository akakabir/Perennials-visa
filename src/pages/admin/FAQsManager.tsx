import React, { useState } from 'react';
import { useAppContext, DEFAULT_FAQS } from '../../store/AppContext';
import { FAQ } from '../../types';
import { Plus, Edit2, Trash2, X, Save, HelpCircle, RotateCcw } from 'lucide-react';
import { Button } from '../../components/Button';

// [UI COMPONENT] FAQsManager - Admin management for public FAQs
export default function FAQsManager() {
  const { faqs, addFAQ, updateFAQ, deleteFAQ } = useAppContext();
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    const question = (formData.get('question') as string || '').trim();
    const answer = (formData.get('answer') as string || '').trim();
    const order = Number(formData.get('order')) || (faqs.length + 1);

    if (!question || !answer) {
      alert('Please fill in both the question and the answer.');
      return;
    }

    setSaving(true);
    try {
      if (isAdding) {
        await addFAQ({
          id: `faq-${Date.now()}`,
          question,
          answer,
          order
        });
        setIsAdding(false);
      } else if (editingFaq) {
        await updateFAQ({
          ...editingFaq,
          question,
          answer,
          order
        });
        setEditingFaq(null);
      }
    } catch (err: any) {
      console.error('Error saving FAQ:', err);
      alert(err.message || 'Failed to save FAQ');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this FAQ? It will be immediately removed from the public website.')) {
      try {
        await deleteFAQ(id);
      } catch (err: any) {
        console.error('Error deleting FAQ:', err);
        alert(err.message || 'Failed to delete FAQ');
      }
    }
  };

  const sortedFaqs = [...faqs].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const handleLoadStarterFaqs = async () => {
    setSaving(true);
    try {
      await Promise.all(DEFAULT_FAQS.map(faq => addFAQ(faq)));
    } catch (err: any) {
      console.error('Error loading starter FAQs:', err);
      alert(err.message || 'Failed to load starter FAQs');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#3E3A35] flex items-center gap-2.5">
            <HelpCircle className="w-6 h-6 text-[#E2B87C]" />
            <span>FAQs Manager</span>
          </h1>
          <p className="text-xs text-[#7A7369] mt-0.5">
            Manage question-and-answer pairs displayed in the dedicated FAQs page and interactive folders.
          </p>
        </div>
        {!isAdding && !editingFaq && (
          <Button onClick={() => setIsAdding(true)} className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>Add FAQ</span>
          </Button>
        )}
      </div>

      {/* Add or Edit Form */}
      {(isAdding || editingFaq) && (
        <div className="bg-[#FCFBF8] border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-[#E6DFD5]">
            <h2 className="text-lg font-bold text-[#3E3A35]">
              {isAdding ? 'Add New Question & Answer' : 'Edit Question & Answer'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setEditingFaq(null);
              }}
              className="text-[#7A7369] hover:text-[#3E3A35] p-1.5 rounded-lg hover:bg-[#F0EEE9]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form key={editingFaq ? editingFaq.id : 'new-faq'} onSubmit={handleSave} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#7A7369] mb-1.5">
                Question
              </label>
              <input
                required
                name="question"
                defaultValue={editingFaq ? editingFaq.question : ''}
                placeholder="e.g. Can I apply for a family visa under this program?"
                className="w-full bg-white border border-[#D9CFBE] rounded-xl px-4 py-2.5 text-sm text-[#3E3A35] outline-none focus:border-[#E2B87C] placeholder-[#7A7369]/50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#7A7369] mb-1.5">
                Answer
              </label>
              <textarea
                required
                name="answer"
                rows={4}
                defaultValue={editingFaq ? editingFaq.answer : ''}
                placeholder="Provide a clear, detailed, and helpful answer for prospective applicants..."
                className="w-full bg-white border border-[#D9CFBE] rounded-xl px-4 py-2.5 text-sm text-[#3E3A35] outline-none focus:border-[#E2B87C] placeholder-[#7A7369]/50 resize-y"
              />
            </div>

            <div className="w-full sm:w-48">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#7A7369] mb-1.5">
                Display Order
              </label>
              <input
                type="number"
                name="order"
                min="1"
                defaultValue={editingFaq ? (editingFaq.order ?? 1) : (faqs.length + 1)}
                className="w-full bg-white border border-[#D9CFBE] rounded-xl px-4 py-2 text-sm text-[#3E3A35] outline-none focus:border-[#E2B87C]"
              />
            </div>

            <div className="flex items-center gap-3 pt-3">
              <Button type="submit" disabled={saving} className="flex items-center gap-2">
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : (isAdding ? 'Create FAQ' : 'Save Changes')}</span>
              </Button>
              <button
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setEditingFaq(null);
                }}
                className="px-4 py-2 text-sm text-[#7A7369] hover:text-[#3E3A35] font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FAQ List */}
      <div className="space-y-3">
        {sortedFaqs.map((faq, index) => (
          <div
            key={faq.id}
            className="bg-[#FCFBF8] border border-[#E6DFD5] hover:border-[#E2B87C]/50 rounded-2xl p-5 sm:p-6 transition-all shadow-sm flex flex-col sm:flex-row sm:items-start justify-between gap-4 group"
          >
            <div className="flex items-start gap-4 flex-1">
              <div className="w-8 h-8 rounded-full bg-[#FAF8F4] border border-[#E2B87C]/40 text-[#8B6F4E] flex items-center justify-center font-mono text-xs font-bold shrink-0 mt-0.5">
                {faq.order ?? (index + 1)}
              </div>
              <div className="space-y-1.5 flex-1">
                <h3 className="font-serif font-bold text-base sm:text-lg text-[#3E3A35]">
                  {faq.question}
                </h3>
                <p className="text-sm text-[#7A7369] leading-relaxed font-normal whitespace-pre-line">
                  {faq.answer}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-start shrink-0 pt-2 sm:pt-0">
              <button
                onClick={() => {
                  setEditingFaq(faq);
                  setIsAdding(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                title="Edit FAQ"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#7A7369] hover:text-[#3E3A35] bg-[#FAF8F4] hover:bg-[#F0EEE9] border border-[#E6DFD5] rounded-lg transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                onClick={() => handleDelete(faq.id)}
                title="Remove FAQ"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50/70 hover:bg-red-100/70 border border-red-200/80 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ))}

        {sortedFaqs.length === 0 && (
          <div className="text-center py-12 bg-[#FCFBF8] border border-[#E6DFD5] rounded-2xl p-8">
            <HelpCircle className="w-12 h-12 text-[#CACACB] mx-auto mb-3" />
            <h3 className="font-serif font-bold text-lg text-[#3E3A35] mb-1">No FAQs Added Yet</h3>
            <p className="text-xs text-[#7A7369] mb-4">Click "Add FAQ" to publish your first frequently asked question, or load the starter FAQs.</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button onClick={() => setIsAdding(true)}>
                <Plus className="w-4 h-4 mr-1.5" />
                Add FAQ
              </Button>
              <Button variant="outline" disabled={saving} onClick={handleLoadStarterFaqs}>
                <RotateCcw className="w-4 h-4 mr-1.5" />
                Load Starter FAQs
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
