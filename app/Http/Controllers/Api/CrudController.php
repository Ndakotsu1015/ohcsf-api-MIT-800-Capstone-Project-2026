<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Generic JSON CRUD controller.
 *
 * Query parameters on index:
 *   search=text        matches any $searchable column (supports relation.column)
 *   <filter>=value     exact match for any $filterable column
 *   sort=col | -col    ordering (must be in $sortable)
 *   per_page=n         page size (max 100); all=1 returns up to 1000 rows unpaginated
 */
abstract class CrudController extends Controller
{
    /** @var class-string<Model> */
    protected string $model;

    protected array $with = [];

    protected array $showWith = [];

    protected array $withCount = [];

    protected array $searchable = ['name'];

    protected array $filterable = [];

    protected array $sortable = ['id', 'name', 'created_at'];

    protected string $defaultSort = 'name';

    /** Roles allowed to create/update/delete. Empty = any signed-in user. */
    protected array $writeRoles = ['super_admin', 'hr_officer'];

    abstract protected function rules(Request $request, ?Model $record = null): array;

    /** Extra constraints for index (override in subclasses). */
    protected function scopeIndex(Builder $query, Request $request): void {}

    /** Transform validated data before saving (override in subclasses). */
    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        return $data;
    }

    public function index(Request $request): JsonResponse
    {
        $query = $this->model::query()->with($this->with)->withCount($this->withCount);

        if ($term = trim((string) $request->query('search'))) {
            $query->where(function (Builder $q) use ($term) {
                foreach ($this->searchable as $col) {
                    if (str_contains($col, '.')) {
                        [$rel, $field] = explode('.', $col, 2);
                        $q->orWhereHas($rel, fn (Builder $r) => $r->where($field, 'like', "%{$term}%"));
                    } else {
                        $q->orWhere($col, 'like', "%{$term}%");
                    }
                }
            });
        }

        foreach ($this->filterable as $col) {
            if ($request->filled($col)) {
                $query->where($col, $request->query($col));
            }
        }

        $this->scopeIndex($query, $request);

        $sort = (string) $request->query('sort', $this->defaultSort);
        $dir = str_starts_with($sort, '-') ? 'desc' : 'asc';
        $col = ltrim($sort, '-');
        if (in_array($col, $this->sortable, true)) {
            $query->orderBy($col, $dir);
        }

        if ($request->boolean('all')) {
            return response()->json(['data' => $query->limit(1000)->get()]);
        }

        return response()->json($query->paginate(min((int) $request->query('per_page', 15), 100)));
    }

    public function show(int $id): JsonResponse
    {
        $record = $this->model::with($this->showWith ?: $this->with)->withCount($this->withCount)->findOrFail($id);

        return response()->json(['data' => $record]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeWrite($request);
        $data = $this->prepare($request->validate($this->rules($request)), $request);
        $record = $this->model::create($data);
        $this->afterSave($record, $request, true);

        return response()->json(['data' => $record->fresh($this->with), 'message' => 'Record created successfully.'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizeWrite($request);
        $record = $this->model::findOrFail($id);
        $data = $this->prepare($request->validate($this->rules($request, $record)), $request, $record);
        $record->update($data);
        $this->afterSave($record, $request, false);

        return response()->json(['data' => $record->fresh($this->with), 'message' => 'Record updated successfully.']);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizeWrite($request);
        $this->model::findOrFail($id)->delete();

        return response()->json(['message' => 'Record deleted successfully.']);
    }

    protected function afterSave(Model $record, Request $request, bool $created): void {}

    protected function authorizeWrite(Request $request): void
    {
        if ($this->writeRoles && ! $request->user()?->hasRole(...$this->writeRoles)) {
            abort(response()->json(['message' => 'You do not have permission to change these records.'], 403));
        }
    }
}
