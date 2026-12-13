<?php

namespace App\Http\Controllers\Api;

use App\Models\Circular;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class CircularController extends CrudController
{
    protected string $model = Circular::class;

    protected array $with = ['author:id,name'];

    protected array $searchable = ['title', 'ref_no', 'body'];

    protected array $filterable = ['category', 'priority'];

    protected array $sortable = ['id', 'title', 'published_at'];

    protected string $defaultSort = '-published_at';

    protected array $writeRoles = ['super_admin', 'hocsf', 'permanent_secretary', 'hr_officer'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'ref_no' => 'required|string|max:100|unique:circulars,ref_no'.($record ? ','.$record->id : ''),
            'title' => 'required|string|max:255',
            'body' => 'required|string',
            'category' => 'required|in:Circular,Memo,Announcement,Event',
            'priority' => 'required|in:Normal,Important,Urgent',
            'published_at' => 'nullable|date',
        ];
    }

    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        if (! $record) {
            $data['author_id'] = $request->user()->id;
            $data['published_at'] ??= now();
        }

        return $data;
    }
}
