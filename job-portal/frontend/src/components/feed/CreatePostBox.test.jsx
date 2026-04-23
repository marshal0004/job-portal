import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CreatePostBox from './CreatePostBox';

// Mock the posts API
vi.mock('../../api/posts', () => ({
  postsAPI: {
    createPost: vi.fn(),
  },
}));

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock the formatters module
vi.mock('../../utils/formatters', () => ({
  getInitials: vi.fn((name) => {
    if (!name) return '?';
    return name.split(' ').filter(Boolean).map((w) => w[0].toUpperCase()).slice(0, 2).join('');
  }),
}));

import { postsAPI } from '../../api/posts';
import { toast } from 'sonner';

describe('CreatePostBox', () => {
  const defaultProps = {
    currentUser: { name: 'John Doe' },
    onPostCreated: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('rendering - collapsed state', () => {
    it('renders collapsed state by default', () => {
      render(<CreatePostBox {...defaultProps} />);

      expect(screen.getByText('Start a post…')).toBeInTheDocument();
    });

    it('displays user initials in avatar', () => {
      render(<CreatePostBox {...defaultProps} />);

      expect(screen.getByText('JD')).toBeInTheDocument();
    });

    it('displays initials for user with no name (defaults to "You")', () => {
      render(<CreatePostBox currentUser={{}} onPostCreated={vi.fn()} />);

      // When no name/full_name, falls back to 'You', initials = 'Y'
      expect(screen.getByText('Y')).toBeInTheDocument();
    });

    it('uses full_name when name is not provided', () => {
      render(<CreatePostBox currentUser={{ full_name: 'Jane Smith' }} onPostCreated={vi.fn()} />);

      expect(screen.getByText('JS')).toBeInTheDocument();
    });

    it('defaults to "You" initials when no user info', () => {
      render(<CreatePostBox currentUser={null} onPostCreated={vi.fn()} />);

      // Falls back to 'You', initials = 'Y'
      expect(screen.getByText('Y')).toBeInTheDocument();
    });

    it('does not show textarea in collapsed state', () => {
      render(<CreatePostBox {...defaultProps} />);

      expect(screen.queryByPlaceholderText('What do you want to talk about?')).not.toBeInTheDocument();
    });
  });

  describe('expanding the composer', () => {
    it('expands when clicking "Start a post"', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.getByPlaceholderText('What do you want to talk about?')).toBeInTheDocument();
    });

    it('shows user name in expanded state', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Creating a post')).toBeInTheDocument();
    });

    it('shows close button in expanded state', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.getByLabelText('Close')).toBeInTheDocument();
    });

    it('shows post type selector buttons', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.getByText('Text')).toBeInTheDocument();
      expect(screen.getByText('Image')).toBeInTheDocument();
      expect(screen.getByText('Article')).toBeInTheDocument();
    });

    it('shows Cancel and Post buttons', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
      // The Post button is the submit button - find by text content
      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      expect(postButton).toBeDefined();
    });

    it('shows character count', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.getByText('0 characters')).toBeInTheDocument();
    });
  });

  describe('cancelling the composer', () => {
    it('collapses when clicking Close button', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      await act(async () => {
        fireEvent.click(screen.getByLabelText('Close'));
      });

      expect(screen.getByText('Start a post…')).toBeInTheDocument();
      expect(screen.queryByPlaceholderText('What do you want to talk about?')).not.toBeInTheDocument();
    });

    it('collapses when clicking Cancel button', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
      });

      expect(screen.getByText('Start a post…')).toBeInTheDocument();
    });

    it('resets content on cancel', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      const textarea = screen.getByPlaceholderText('What do you want to talk about?');
      await act(async () => {
        fireEvent.change(textarea, { target: { value: 'Some content' } });
      });

      await act(async () => {
        fireEvent.click(screen.getByLabelText('Close'));
      });

      // Re-expand to verify it was reset
      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.getByPlaceholderText('What do you want to talk about?')).toHaveValue('');
    });

    it('resets post type to TEXT on cancel', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      // Switch to Image type
      await act(async () => {
        fireEvent.click(screen.getByText('Image'));
      });

      expect(screen.getByPlaceholderText('https://example.com/image.jpg')).toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
      });

      // Re-expand and verify it's back to TEXT type
      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      expect(screen.queryByPlaceholderText('https://example.com/image.jpg')).not.toBeInTheDocument();
    });
  });

  describe('typing content', () => {
    it('updates character count when typing', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      const textarea = screen.getByPlaceholderText('What do you want to talk about?');
      await act(async () => {
        fireEvent.change(textarea, { target: { value: 'Hello world' } });
      });

      expect(screen.getByText('11 characters')).toBeInTheDocument();
    });

    it('enables Post button when content is entered', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      expect(postButton).toBeDisabled();

      const textarea = screen.getByPlaceholderText('What do you want to talk about?');
      await act(async () => {
        fireEvent.change(textarea, { target: { value: 'Hello' } });
      });

      expect(postButton).not.toBeDisabled();
    });

    it('disables Post button with only whitespace', async () => {
      render(<CreatePostBox {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      const textarea = screen.getByPlaceholderText('What do you want to talk about?');
      await act(async () => {
        fireEvent.change(textarea, { target: { value: '   ' } });
      });

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      expect(postButton).toBeDisabled();
    });
  });

  describe('post type switching', () => {
    async function expandComposer() {
      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });
    }

    it('shows Image URL input when Image type is selected', async () => {
      render(<CreatePostBox {...defaultProps} />);
      await expandComposer();

      await act(async () => {
        fireEvent.click(screen.getByText('Image'));
      });

      expect(screen.getByText('Image URL')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('https://example.com/image.jpg')).toBeInTheDocument();
    });

    it('shows Article fields when Article type is selected', async () => {
      render(<CreatePostBox {...defaultProps} />);
      await expandComposer();

      await act(async () => {
        fireEvent.click(screen.getByText('Article'));
      });

      expect(screen.getByText('Article URL')).toBeInTheDocument();
      expect(screen.getByText('Title')).toBeInTheDocument();
      expect(screen.getByText('Description')).toBeInTheDocument();
      expect(screen.getByText('Cover Image URL (optional)')).toBeInTheDocument();
    });

    it('removes Image URL input when switching back to Text', async () => {
      render(<CreatePostBox {...defaultProps} />);
      await expandComposer();

      await act(async () => {
        fireEvent.click(screen.getByText('Image'));
      });
      expect(screen.getByPlaceholderText('https://example.com/image.jpg')).toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByText('Text'));
      });
      expect(screen.queryByPlaceholderText('https://example.com/image.jpg')).not.toBeInTheDocument();
    });

    it('removes Article fields when switching to Text', async () => {
      render(<CreatePostBox {...defaultProps} />);
      await expandComposer();

      await act(async () => {
        fireEvent.click(screen.getByText('Article'));
      });
      expect(screen.getByText('Article URL')).toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByText('Text'));
      });
      expect(screen.queryByText('Article URL')).not.toBeInTheDocument();
    });
  });

  describe('submitting a post', () => {
    async function expandAndType() {
      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });
      const textarea = screen.getByPlaceholderText('What do you want to talk about?');
      await act(async () => {
        fireEvent.change(textarea, { target: { value: 'Hello world' } });
      });
    }

    it('calls postsAPI.createPost with TEXT type on submit', async () => {
      postsAPI.createPost.mockResolvedValue({ data: { post: { id: 'p1', content: 'Hello world' } } });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(postsAPI.createPost).toHaveBeenCalledWith({
        content: 'Hello world',
        post_type: 'TEXT',
      });
    });

    it('calls onPostCreated with the new post data', async () => {
      const newPost = { id: 'p1', content: 'Hello world' };
      postsAPI.createPost.mockResolvedValue({ data: { post: newPost } });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(defaultProps.onPostCreated).toHaveBeenCalledWith(newPost);
    });

    it('shows success toast on successful post', async () => {
      postsAPI.createPost.mockResolvedValue({ data: { post: { id: 'p1' } } });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(toast.success).toHaveBeenCalledWith('Post published!');
    });

    it('resets the composer after successful post', async () => {
      postsAPI.createPost.mockResolvedValue({ data: { post: { id: 'p1' } } });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(screen.getByText('Start a post…')).toBeInTheDocument();
    });

    it('shows error toast on failed post', async () => {
      postsAPI.createPost.mockRejectedValue(new Error('Server error'));
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to create post');
    });

    it('does not submit when content is empty', async () => {
      render(<CreatePostBox {...defaultProps} />);
      await act(async () => {
        fireEvent.click(screen.getByText('Start a post…'));
      });

      // Try to click Post button while disabled
      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));

      // Button should be disabled, but let's try clicking anyway
      expect(postButton).toBeDisabled();
      // Even if we force a click, the handler should not call API for empty content
    });

    it('sends image_url for IMAGE type posts', async () => {
      postsAPI.createPost.mockResolvedValue({ data: { post: { id: 'p1' } } });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      await act(async () => {
        fireEvent.click(screen.getByText('Image'));
      });

      const imageUrlInput = screen.getByPlaceholderText('https://example.com/image.jpg');
      await act(async () => {
        fireEvent.change(imageUrlInput, { target: { value: 'https://img.png' } });
      });

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(postsAPI.createPost).toHaveBeenCalledWith({
        content: 'Hello world',
        post_type: 'IMAGE',
        image_url: 'https://img.png',
      });
    });

    it('sends metadata for ARTICLE type posts', async () => {
      postsAPI.createPost.mockResolvedValue({ data: { post: { id: 'p1' } } });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      await act(async () => {
        fireEvent.click(screen.getByText('Article'));
      });

      const articleUrlInput = screen.getByPlaceholderText('https://example.com/article');
      const titleInput = screen.getByPlaceholderText('Article title');
      const descInput = screen.getByPlaceholderText('Brief description of the article');

      await act(async () => {
        fireEvent.change(articleUrlInput, { target: { value: 'https://article.com' } });
      });
      await act(async () => {
        fireEvent.change(titleInput, { target: { value: 'Test Article' } });
      });
      await act(async () => {
        fireEvent.change(descInput, { target: { value: 'Article description' } });
      });

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(postsAPI.createPost).toHaveBeenCalledWith({
        content: 'Hello world',
        post_type: 'ARTICLE',
        metadata: {
          url: 'https://article.com',
          title: 'Test Article',
          description: 'Article description',
        },
      });
    });

    it('does not include empty optional fields in ARTICLE metadata', async () => {
      postsAPI.createPost.mockResolvedValue({ data: { post: { id: 'p1' } } });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      await act(async () => {
        fireEvent.click(screen.getByText('Article'));
      });

      // Only fill the URL, leave title and description empty
      const articleUrlInput = screen.getByPlaceholderText('https://example.com/article');
      await act(async () => {
        fireEvent.change(articleUrlInput, { target: { value: 'https://article.com' } });
      });

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(postsAPI.createPost).toHaveBeenCalledWith({
        content: 'Hello world',
        post_type: 'ARTICLE',
        metadata: {
          url: 'https://article.com',
        },
      });
    });

    it('uses res.data if res.data.post is not present', async () => {
      const newPost = { id: 'p1', content: 'Hello world' };
      postsAPI.createPost.mockResolvedValue({ data: newPost });
      render(<CreatePostBox {...defaultProps} />);
      await expandAndType();

      const postButtons = screen.getAllByRole('button');
      const postButton = postButtons.find(btn => btn.textContent.includes('Post'));
      await act(async () => {
        fireEvent.click(postButton);
      });

      expect(defaultProps.onPostCreated).toHaveBeenCalledWith(newPost);
    });
  });
});
