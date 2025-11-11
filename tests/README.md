# Running Unit Tests

This project uses [Vitest](https://vitest.dev/) for unit testing.

## Prerequisites

Make sure you have a MongoDB instance running for tests. The tests will use:

- `MONGODB_TEST_URL` environment variable, or
- Default: `mongodb://localhost:27017/gathio-test`

## Running Tests

### Run all unit tests once

```bash
pnpm test:unit
```

### Run tests in watch mode (for development)

```bash
pnpm test:unit:watch
```

### Run tests with coverage report

```bash
pnpm test:unit:coverage
```

## Test Structure

- **Location**: `tests/unit/`
- **Naming**: `*.test.ts`
- **Framework**: Vitest

### Current Tests

- `tests/unit/rsvp.test.ts` - Tests for RSVP functionality including:
  - Creating RSVPs with different statuses (attending, maybe, declined)
  - Updating RSVP status
  - Capacity management
  - Grouping attendees by status
  - Removing attendees

## Writing Tests

Tests use Vitest's API which is Jest-compatible:

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

describe("My Feature", () => {
  beforeEach(() => {
    // Setup before each test
  });

  it("should do something", () => {
    expect(true).toBe(true);
  });
});
```

### Mocking

Use `vi` from Vitest for mocking:

```typescript
vi.mock("../../src/helpers.js", () => ({
  addToLog: vi.fn(),
}));
```

## Configuration

Vitest configuration is in `vitest.config.ts`.

Key settings:

- Test timeout: 10 seconds
- Environment: Node
- Coverage provider: v8
