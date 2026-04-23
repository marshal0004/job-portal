import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import PostCard from './PostCard';

// Mock the posts API
vi.mock('../../api/posts', () => ({
  postsAPI: {
    toggleLike: vi.fn(),
    deletePost: vi.fn(),
    sharePost: vi.fn(),
    updatePost: vi.fn(),
    getComments: vi.fn(),
    addComment: vi.fn(),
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
  formatRelativeDate: vi.fn(() => '2 hours ago'),
  getInitials: vi.fn((name) => {
    if (!name) return '?';
    return name.split(' ').filter(Boolean).map((w) => w[0].toUpperCase()).slice(0, 2).join('');
  }),
}));

// Mock CommentSection to avoid complex nested rendering
vi.mock('./CommentSection', () => ({
  default: function MockCommentSection({ postId }) {
    return <div data-testid="comment-section" data-post-id={postId}>Comment Section</div>;
  },
}));

import { postsAPI } from '../../api/posts';
import { toast } from 'sonner';

describe('PostCard', () => {
  const basePost = {
    id: 'post1',
    content: 'Hello world! This is a test post.',
    author_name: 'Alice Johnson',
    author_headline: 'Software Engineer',
    author_id: 'user1',
    created_at: '2024-01-15T10:00:00Z',
    post_type: 'TEXT',
    like_count: 5,
    comment_count: 2,
    share_count: 1,
    is_liked: false,
  };

  const defaultProps = {
    post: basePost,
    currentUserId: 'user2',
    onPostDeleted: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('rendering - basic post', () => {
    it('renders the post content', () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.getByText('Hello world! This is a test post.')).toBeInTheDocument();
    });

    it('renders the author name', () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    });

    it('renders the author headline', () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.getByText('Software Engineer')).toBeInTheDocument();
    });

    it('renders the author initials in avatar', () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.getByText('AJ')).toBeInTheDocument();
    });

    it('renders relative date', () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.getByText('2 hours ago')).toBeInTheDocument();
    });

    it('renders action buttons', () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.getByText('Like')).toBeInTheDocument();
      expect(screen.getByText('Comment')).toBeInTheDocument();
      expect(screen.getByText('Repost')).toBeInTheDocument();
    });

    it('renders reaction counts', () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.getByText('5')).toBeInTheDocument(); // likes
      expect(screen.getByText('2 comments')).toBeInTheDocument();
      expect(screen.getByText('1 repost')).toBeInTheDocument();
    });

    it('renders "comment" singular for 1 comment', () => {
      render(<PostCard {...defaultProps} post={{ ...basePost, comment_count: 1 }} />);

      expect(screen.getByText('1 comment')).toBeInTheDocument();
    });

    it('renders "reposts" plural for multiple', () => {
      render(<PostCard {...defaultProps} post={{ ...basePost, share_count: 3 }} />);

      expect(screen.getByText('3 reposts')).toBeInTheDocument();
    });

    it('does not render reaction summary when all counts are zero', () => {
      render(<PostCard {...defaultProps} post={{ ...basePost, like_count: 0, comment_count: 0, share_count: 0 }} />);

      expect(screen.queryByText('comments')).not.toBeInTheDocument();
      expect(screen.queryByText('repost')).not.toBeInTheDocument();
    });
  });

  describe('author fallback', () => {
    it('uses user_name when author_name is not present', () => {
      const post = { ...basePost, author_name: undefined, user_name: 'Bob Smith' };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Bob Smith')).toBeInTheDocument();
    });

    it('defaults to "Anonymous" when no name is present', () => {
      const post = { ...basePost, author_name: undefined, user_name: undefined };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Anonymous')).toBeInTheDocument();
    });

    it('uses user_headline when author_headline is not present', () => {
      const post = { ...basePost, author_headline: undefined, user_headline: 'Designer' };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Designer')).toBeInTheDocument();
    });
  });

  describe('own post menu', () => {
    it('shows menu button for own posts', () => {
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      expect(screen.getByLabelText('More options')).toBeInTheDocument();
    });

    it('does not show menu button for other users posts', () => {
      render(<PostCard {...defaultProps} currentUserId="user2" />);

      expect(screen.queryByLabelText('More options')).not.toBeInTheDocument();
    });

    it('shows Edit and Delete options when menu is clicked', async () => {
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await act(async () => {
        fireEvent.click(screen.getByLabelText('More options'));
      });

      expect(screen.getByText('Edit')).toBeInTheDocument();
      expect(screen.getByText('Delete')).toBeInTheDocument();
    });
  });

  describe('like functionality', () => {
    it('shows "Like" when not liked', () => {
      render(<PostCard {...defaultProps} post={{ ...basePost, is_liked: false }} />);

      expect(screen.getByText('Like')).toBeInTheDocument();
    });

    it('shows "Liked" when already liked', () => {
      render(<PostCard {...defaultProps} post={{ ...basePost, is_liked: true, liked: true }} />);

      expect(screen.getByText('Liked')).toBeInTheDocument();
    });

    it('calls toggleLike on Like button click', async () => {
      postsAPI.toggleLike.mockResolvedValue({});
      render(<PostCard {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Like'));
      });

      expect(postsAPI.toggleLike).toHaveBeenCalledWith('post1');
    });

    it('optimistically updates like state', async () => {
      postsAPI.toggleLike.mockResolvedValue({});
      render(<PostCard {...defaultProps} post={{ ...basePost, is_liked: false, like_count: 5 }} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Like'));
      });

      expect(screen.getByText('Liked')).toBeInTheDocument();
    });

    it('reverts like on API error', async () => {
      postsAPI.toggleLike.mockRejectedValue(new Error('Failed'));
      render(<PostCard {...defaultProps} post={{ ...basePost, is_liked: false, like_count: 5 }} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Like'));
      });

      // Wait for the state to revert
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to toggle like');
      expect(screen.getByText('Like')).toBeInTheDocument();
    });

    it('increments like count when liking', async () => {
      postsAPI.toggleLike.mockResolvedValue({});
      render(<PostCard {...defaultProps} post={{ ...basePost, is_liked: false, like_count: 5 }} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Like'));
      });

      // Count should go from 5 to 6
      expect(screen.getByText('(6)')).toBeInTheDocument();
    });

    it('decrements like count when unliking', async () => {
      postsAPI.toggleLike.mockResolvedValue({});
      render(<PostCard {...defaultProps} post={{ ...basePost, is_liked: true, liked: true, like_count: 5 }} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Liked'));
      });

      // Count should go from 5 to 4
      expect(screen.getByText('(4)')).toBeInTheDocument();
    });
  });

  describe('comment functionality', () => {
    it('toggles comment section on Comment click', async () => {
      render(<PostCard {...defaultProps} />);

      expect(screen.queryByTestId('comment-section')).not.toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByText('Comment'));
      });

      expect(screen.getByTestId('comment-section')).toBeInTheDocument();
    });

    it('hides comment section on second click', async () => {
      render(<PostCard {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Comment'));
      });
      expect(screen.getByTestId('comment-section')).toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByText('Comment'));
      });
      expect(screen.queryByTestId('comment-section')).not.toBeInTheDocument();
    });

    it('passes postId to CommentSection', async () => {
      render(<PostCard {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Comment'));
      });

      expect(screen.getByTestId('comment-section')).toHaveAttribute('data-post-id', 'post1');
    });
  });

  describe('share functionality', () => {
    it('calls sharePost on Repost click', async () => {
      postsAPI.sharePost.mockResolvedValue({ data: {} });
      render(<PostCard {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Repost'));
      });

      expect(postsAPI.sharePost).toHaveBeenCalledWith('post1', { content: '' });
    });

    it('shows success toast on share', async () => {
      postsAPI.sharePost.mockResolvedValue({ data: {} });
      render(<PostCard {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Repost'));
      });

      expect(toast.success).toHaveBeenCalledWith('Post shared!');
    });

    it('increments share count on success', async () => {
      postsAPI.sharePost.mockResolvedValue({ data: {} });
      render(<PostCard {...defaultProps} post={{ ...basePost, share_count: 1 }} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Repost'));
      });

      expect(screen.getByText('2 reposts')).toBeInTheDocument();
    });

    it('shows error toast on share failure', async () => {
      postsAPI.sharePost.mockRejectedValue(new Error('Failed'));
      render(<PostCard {...defaultProps} />);

      await act(async () => {
        fireEvent.click(screen.getByText('Repost'));
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to share post');
    });
  });

  describe('delete functionality', () => {
    async function openMenuAndClickDelete() {
      await act(async () => {
        fireEvent.click(screen.getByLabelText('More options'));
      });
      await act(async () => {
        fireEvent.click(screen.getByText('Delete'));
      });
    }

    it('calls deletePost on Delete click', async () => {
      postsAPI.deletePost.mockResolvedValue({});
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickDelete();

      expect(postsAPI.deletePost).toHaveBeenCalledWith('post1');
    });

    it('calls onPostDeleted with post id on success', async () => {
      postsAPI.deletePost.mockResolvedValue({});
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickDelete();

      expect(defaultProps.onPostDeleted).toHaveBeenCalledWith('post1');
    });

    it('shows success toast on delete', async () => {
      postsAPI.deletePost.mockResolvedValue({});
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickDelete();

      expect(toast.success).toHaveBeenCalledWith('Post deleted');
    });

    it('shows error toast on delete failure', async () => {
      postsAPI.deletePost.mockRejectedValue(new Error('Failed'));
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickDelete();

      expect(toast.error).toHaveBeenCalledWith('Failed to delete post');
    });
  });

  describe('edit functionality', () => {
    async function openMenuAndClickEdit() {
      await act(async () => {
        fireEvent.click(screen.getByLabelText('More options'));
      });
      await act(async () => {
        fireEvent.click(screen.getByText('Edit'));
      });
    }

    it('opens edit modal on Edit click', async () => {
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickEdit();

      expect(screen.getByText('Edit Post')).toBeInTheDocument();
    });

    it('calls updatePost on save', async () => {
      postsAPI.updatePost.mockResolvedValue({});
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickEdit();

      const editTextarea = screen.getByDisplayValue('Hello world! This is a test post.');
      await act(async () => {
        fireEvent.change(editTextarea, { target: { value: 'Updated content' } });
      });

      await act(async () => {
        fireEvent.click(screen.getByText('Save'));
      });

      expect(postsAPI.updatePost).toHaveBeenCalledWith('post1', { content: 'Updated content' });
    });

    it('shows success toast on update', async () => {
      postsAPI.updatePost.mockResolvedValue({});
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickEdit();

      const editTextarea = screen.getByDisplayValue('Hello world! This is a test post.');
      await act(async () => {
        fireEvent.change(editTextarea, { target: { value: 'Updated content' } });
      });

      await act(async () => {
        fireEvent.click(screen.getByText('Save'));
      });

      expect(toast.success).toHaveBeenCalledWith('Post updated');
    });

    it('shows error toast on update failure', async () => {
      postsAPI.updatePost.mockRejectedValue(new Error('Failed'));
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickEdit();

      const editTextarea = screen.getByDisplayValue('Hello world! This is a test post.');
      await act(async () => {
        fireEvent.change(editTextarea, { target: { value: 'Updated content' } });
      });

      await act(async () => {
        fireEvent.click(screen.getByText('Save'));
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to update post');
    });

    it('closes edit modal on Cancel', async () => {
      render(<PostCard {...defaultProps} currentUserId="user1" />);

      await openMenuAndClickEdit();
      expect(screen.getByText('Edit Post')).toBeInTheDocument();

      // In the modal, there's a Cancel button
      const cancelButtons = screen.getAllByText('Cancel');
      await act(async () => {
        fireEvent.click(cancelButtons[cancelButtons.length - 1]); // modal cancel is the last one
      });

      expect(screen.queryByText('Edit Post')).not.toBeInTheDocument();
    });
  });

  describe('post type rendering', () => {
    it('renders IMAGE type with image', () => {
      const post = {
        ...basePost,
        post_type: 'IMAGE',
        image_url: 'https://example.com/image.jpg',
      };
      render(<PostCard {...defaultProps} post={post} />);

      const img = screen.getByAltText('Post attachment');
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute('src', 'https://example.com/image.jpg');
    });

    it('renders ARTICLE type with article embed', () => {
      const post = {
        ...basePost,
        post_type: 'ARTICLE',
        metadata: {
          url: 'https://example.com/article',
          title: 'Test Article',
          description: 'Article description',
        },
      };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Test Article')).toBeInTheDocument();
      expect(screen.getByText('Article description')).toBeInTheDocument();
    });

    it('renders SHARE type with shared post embed', () => {
      const post = {
        ...basePost,
        post_type: 'SHARE',
        original_post: {
          author_name: 'Bob Smith',
          content: 'Original post content',
        },
      };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Bob Smith')).toBeInTheDocument();
      expect(screen.getByText('Original post content')).toBeInTheDocument();
    });

    it('renders JOB_SHARE type with job embed', () => {
      const post = {
        ...basePost,
        post_type: 'JOB_SHARE',
        metadata: {
          job_title: 'Senior Developer',
          company: 'Tech Corp',
          location: 'Remote',
        },
      };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Senior Developer')).toBeInTheDocument();
      expect(screen.getByText('Tech Corp')).toBeInTheDocument();
      expect(screen.getByText('Remote')).toBeInTheDocument();
    });

    it('shows post type indicator for non-TEXT types', () => {
      const post = { ...basePost, post_type: 'IMAGE' };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Image')).toBeInTheDocument();
    });

    it('shows "Job" label for JOB_SHARE type', () => {
      const post = {
        ...basePost,
        post_type: 'JOB_SHARE',
        metadata: { job_title: 'Developer' },
      };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Job')).toBeInTheDocument();
    });

    it('does not show type indicator for TEXT type', () => {
      const post = { ...basePost, post_type: 'TEXT' };
      render(<PostCard {...defaultProps} post={post} />);

      // The TEXT type should not show a type indicator in the date line
      // But "Image", "Article", "Share", "Job" should not appear
      expect(screen.queryByText('Image')).not.toBeInTheDocument();
    });
  });

  describe('alternate property names', () => {
    it('uses user_id when author_id is not present', () => {
      const post = { ...basePost, author_id: undefined, user_id: 'user1' };
      render(<PostCard {...defaultProps} post={post} currentUserId="user1" />);

      expect(screen.getByLabelText('More options')).toBeInTheDocument();
    });

    it('uses likes_count when like_count is not present', () => {
      const post = { ...basePost, like_count: undefined, likes_count: 10 };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('(10)')).toBeInTheDocument();
    });

    it('uses comments_count when comment_count is not present', () => {
      const post = { ...basePost, comment_count: undefined, comments_count: 3 };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('3 comments')).toBeInTheDocument();
    });

    it('uses shares_count when share_count is not present', () => {
      const post = { ...basePost, share_count: undefined, shares_count: 2 };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('2 reposts')).toBeInTheDocument();
    });

    it('uses type when post_type is not present', () => {
      const post = { ...basePost, post_type: undefined, type: 'IMAGE', image_url: 'https://img.jpg' };
      render(<PostCard {...defaultProps} post={post} />);

      expect(screen.getByText('Image')).toBeInTheDocument();
    });
  });
});
