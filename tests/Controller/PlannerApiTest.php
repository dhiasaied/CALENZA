<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class PlannerApiTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
    }

    protected function tearDown(): void
    {
        // Removes only the workspace this test created.
        $id = $this->client->getCookieJar()->get('calenza_ws')?->getValue();
        if ($id) {
            @unlink(\dirname(__DIR__, 2).'/var/workspaces/test/'.$id.'.json');
        }
        parent::tearDown();
    }

    #[DataProvider('views')]
    public function testEveryViewHasItsOwnUrl(string $url, string $view): void
    {
        $crawler = $this->client->request('GET', $url);

        self::assertResponseIsSuccessful();
        self::assertSame($view, $crawler->filter('body')->attr('data-view'));
        self::assertCount(4, $crawler->filter('[data-station]'));
        self::assertSelectorExists('canvas.studio');
    }

    public static function views(): iterable
    {
        yield ['/', 'calendar'];
        yield ['/week', 'week'];
        yield ['/pinboard', 'pinboard'];
        yield ['/focus', 'focus'];
    }

    public function testFirstVisitGetsDemoTasksAroundTheVisitorsToday(): void
    {
        $data = $this->api('GET', '/api/workspace?today=2026-02-28');

        self::assertResponseIsSuccessful();
        self::assertContains('2026-02-28', array_column($data['tasks'], 'date'));
        self::assertContains('2026-03-02', array_column($data['tasks'], 'date'));
        self::assertTrue($this->client->getCookieJar()->get('calenza_ws')->isHttpOnly());
    }

    public function testTaskLifeCycle(): void
    {
        $task = $this->api('POST', '/api/tasks', ['title' => '  Ship it  ', 'date' => '2026-12-16', 'color' => 'pink', 'pinned' => true]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('Ship it', $task['title']);
        self::assertLessThan(0, $task['position']);

        $changed = $this->api('PATCH', '/api/tasks/'.$task['id'], ['done' => true, 'id' => 'ignored']);
        self::assertTrue($changed['done']);
        self::assertSame($task['id'], $changed['id']);
        self::assertContains($changed, $this->api('GET', '/api/workspace')['tasks']);

        $this->api('DELETE', '/api/tasks/'.$task['id']);
        self::assertResponseStatusCodeSame(204);
        $this->api('PATCH', '/api/tasks/'.$task['id'], ['done' => false]);
        self::assertResponseStatusCodeSame(404);
    }

    #[DataProvider('badTasks')]
    public function testBadInputIsExplained(array $input, string $field): void
    {
        $data = $this->api('POST', '/api/tasks', $input + ['title' => 'Fine', 'date' => '2026-12-16']);

        self::assertResponseStatusCodeSame(422);
        self::assertSame([$field], array_keys($data['errors']));
    }

    public static function badTasks(): iterable
    {
        yield [['title' => '   '], 'title'];
        yield [['title' => ['x']], 'title'];
        yield [['date' => '2026-02-30'], 'date'];
        yield [['time' => '25:00'], 'time'];
        yield [['color' => 'mauve'], 'color'];
        yield [['project' => 'Nope'], 'project'];
        yield [['done' => 'yes'], 'done'];
    }

    public function testBoardOrderIsRemembered(): void
    {
        $ids = array_column(array_filter($this->api('GET', '/api/workspace')['tasks'], static fn ($t) => $t['pinned']), 'id');
        $wanted = array_reverse($ids);
        $this->api('PUT', '/api/board', ['ids' => [...$wanted, 'unknown', 7]]);
        self::assertResponseStatusCodeSame(204);

        $pinned = array_filter($this->api('GET', '/api/workspace')['tasks'], static fn ($t) => $t['pinned']);
        usort($pinned, static fn ($a, $b) => $a['position'] <=> $b['position']);
        self::assertSame($wanted, array_column($pinned, 'id'));
    }

    public function testFocusSessionsAreLogged(): void
    {
        $task = $this->api('GET', '/api/workspace')['tasks'][0];
        $session = $this->api('POST', '/api/sessions', ['minutes' => 25, 'taskId' => $task['id']]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame($task['title'], $session['task']);
        self::assertSame($session, $this->api('GET', '/api/workspace')['sessions'][0]);

        $this->api('POST', '/api/sessions', ['minutes' => 0]);
        self::assertResponseStatusCodeSame(422);
    }

    public function testWritesMustBeJson(): void
    {
        $this->client->request('POST', '/api/tasks', ['title' => 'From a form']);
        self::assertResponseStatusCodeSame(415);
    }

    private function api(string $method, string $url, array $body = []): mixed
    {
        $this->client->request($method, $url, server: ['CONTENT_TYPE' => 'application/json'], content: json_encode($body));

        return json_decode($this->client->getResponse()->getContent(), true);
    }
}
